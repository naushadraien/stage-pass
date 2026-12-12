import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { eq, sql } from 'drizzle-orm';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PG_POOL } from '../src/database/database.module';
import { runMigrations } from '../src/database/migrate';
import * as schema from '../src/database/schema';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgres://postgres:postgres@localhost:5432/concert_booking_test';

if (!TEST_DATABASE_URL.endsWith('_test')) {
  throw new Error(
    `Refusing to run integration tests against non-test database: ${TEST_DATABASE_URL}`,
  );
}

describe('Bookings & Concurrency Integration (Real PostgreSQL)', () => {
  let app: INestApplication;
  let httpServer: Parameters<typeof request>[0];
  let pool: Pool;
  let db: NodePgDatabase<typeof schema>;

  let concertId: string;
  let vipTierId: string;
  let frontRowTierId: string;
  let gaTierId: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.DB_POOL_MAX = '50';

    await runMigrations(TEST_DATABASE_URL);

    pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 50 });
    db = drizzle(pool, { schema });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PG_POOL)
      .useValue(pool)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    httpServer = app.getHttpServer() as Parameters<typeof request>[0];
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    await db.delete(schema.idempotencyKeys);
    await db.delete(schema.bookingItems);
    await db.delete(schema.bookings);
    await db.delete(schema.ticketTiers);
    await db.delete(schema.concerts);

    const [concert] = await db
      .insert(schema.concerts)
      .values({
        slug: 'test-concert-2026',
        title: 'Test Concert 2026',
        artist: 'Test Artist',
        venue: 'Test Arena',
        city: 'New York',
        country: 'United States',
        startsAt: new Date('2026-12-30T20:00:00.000Z'),
        description: 'Integration test concert',
      })
      .returning();

    concertId = concert.id;

    const insertedTiers = await db
      .insert(schema.ticketTiers)
      .values([
        {
          concertId,
          tierCode: 'VIP',
          name: 'VIP Lounge',
          description: 'VIP test tier',
          priceCents: 10_000,
          totalQuantity: 10,
          availableQuantity: 10,
        },
        {
          concertId,
          tierCode: 'FRONT_ROW',
          name: 'Front Row',
          description: 'Front Row test tier',
          priceCents: 5_000,
          totalQuantity: 5,
          availableQuantity: 5,
        },
        {
          concertId,
          tierCode: 'GA',
          name: 'General Admission',
          description: 'GA test tier',
          priceCents: 1_000,
          totalQuantity: 1,
          availableQuantity: 1,
        },
      ])
      .returning();

    vipTierId = insertedTiers.find((t) => t.tierCode === 'VIP')!.id;
    frontRowTierId = insertedTiers.find((t) => t.tierCode === 'FRONT_ROW')!.id;
    gaTierId = insertedTiers.find((t) => t.tierCode === 'GA')!.id;
  });

  async function assertInventoryInvariant(): Promise<void> {
    const tiers = await db
      .select()
      .from(schema.ticketTiers)
      .where(eq(schema.ticketTiers.concertId, concertId));

    for (const tier of tiers) {
      const [agg] = await db
        .select({
          bookedQty: sql<number>`COALESCE(SUM(${schema.bookingItems.quantity}), 0)::int`,
        })
        .from(schema.bookingItems)
        .innerJoin(schema.bookings, eq(schema.bookingItems.bookingId, schema.bookings.id))
        .where(eq(schema.bookingItems.ticketTierId, tier.id));

      expect(tier.totalQuantity - tier.availableQuantity).toBe(agg.bookedQty);
      expect(tier.availableQuantity).toBeGreaterThanOrEqual(0);
    }
  }

  it('returns exact USD catalog pricing and sold-out state', async () => {
    await db
      .update(schema.ticketTiers)
      .set({ availableQuantity: 0 })
      .where(eq(schema.ticketTiers.id, gaTierId));

    const res = await request(httpServer).get(`/api/concerts/${concertId}`).expect(200);
    const body = res.body as {
      concert: {
        tiers: Array<{ tierCode: string; priceCents: number; isSoldOut: boolean }>;
      };
    };

    const vip = body.concert.tiers.find((t) => t.tierCode === 'VIP')!;
    const frontRow = body.concert.tiers.find((t) => t.tierCode === 'FRONT_ROW')!;
    const ga = body.concert.tiers.find((t) => t.tierCode === 'GA')!;

    expect(vip.priceCents).toBe(10_000);
    expect(vip.isSoldOut).toBe(false);
    expect(frontRow.priceCents).toBe(5_000);
    expect(ga.priceCents).toBe(1_000);
    expect(ga.isSoldOut).toBe(true);
  });

  it('completes a multi-tier booking and calculates authoritative server total', async () => {
    const res = await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-1',
        mockUserName: 'Alice',
        mockUserEmail: 'alice@example.com',
        paymentMode: 'success',
        // Attempt to pass an untrusted client total; server must ignore it
        totalCents: 1,
        items: [
          { ticketTierId: vipTierId, quantity: 2 },
          { ticketTierId: frontRowTierId, quantity: 1 },
        ],
      })
      .expect(201);

    const body = res.body as {
      booking: { id: string; totalCents: number; bookingReference: string };
      idempotentReplay: boolean;
    };

    // 2 * $100 + 1 * $50 = $250 (25000 cents)
    expect(body.booking.totalCents).toBe(25_000);
    expect(body.booking.bookingReference).toMatch(/^BK-/);
    expect(body.idempotentReplay).toBe(false);

    await request(httpServer).get(`/api/bookings/${body.booking.id}`).expect(200);
    await assertInventoryInvariant();
  });

  it('rejects invalid quantities, duplicate tiers, and wrong-concert tiers', async () => {
    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-1',
        mockUserName: 'Alice',
        mockUserEmail: 'alice@example.com',
        items: [{ ticketTierId: vipTierId, quantity: 0 }],
      })
      .expect(400);

    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-1',
        mockUserName: 'Alice',
        mockUserEmail: 'alice@example.com',
        items: [
          { ticketTierId: vipTierId, quantity: 1 },
          { ticketTierId: vipTierId, quantity: 1 },
        ],
      })
      .expect(400);

    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-1',
        mockUserName: 'Alice',
        mockUserEmail: 'alice@example.com',
        items: [{ ticketTierId: randomUUID(), quantity: 1 }],
      })
      .expect(400);
  });

  it('prevents double-booking when 2 users race for 1 remaining GA ticket', async () => {
    const [res1, res2] = await Promise.all([
      request(httpServer)
        .post('/api/bookings')
        .set('Idempotency-Key', randomUUID())
        .send({
          concertId,
          mockUserId: 'user-race-1',
          mockUserName: 'User One',
          mockUserEmail: 'u1@example.com',
          paymentMode: 'success',
          items: [{ ticketTierId: gaTierId, quantity: 1 }],
        }),
      request(httpServer)
        .post('/api/bookings')
        .set('Idempotency-Key', randomUUID())
        .send({
          concertId,
          mockUserId: 'user-race-2',
          mockUserName: 'User Two',
          mockUserEmail: 'u2@example.com',
          paymentMode: 'success',
          items: [{ ticketTierId: gaTierId, quantity: 1 }],
        }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const [gaTier] = await db
      .select()
      .from(schema.ticketTiers)
      .where(eq(schema.ticketTiers.id, gaTierId));
    expect(gaTier.availableQuantity).toBe(0);

    await assertInventoryInvariant();
  });

  it('allows exactly 10 winners out of 100 concurrent requests for 10 VIP tickets', async () => {
    const requests = Array.from({ length: 100 }, (_, index) =>
      request(httpServer)
        .post('/api/bookings')
        .set('Idempotency-Key', `stress-${index}-${randomUUID()}`)
        .send({
          concertId,
          mockUserId: `stress-user-${index}`,
          mockUserName: `Stress User ${index}`,
          mockUserEmail: `stress${index}@example.com`,
          paymentMode: 'success',
          items: [{ ticketTierId: vipTierId, quantity: 1 }],
        }),
    );

    const responses = await Promise.all(requests);
    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(10);
    expect(conflicts).toHaveLength(90);

    const [vipTier] = await db
      .select()
      .from(schema.ticketTiers)
      .where(eq(schema.ticketTiers.id, vipTierId));
    expect(vipTier.availableQuantity).toBe(0);

    await assertInventoryInvariant();
  });

  it('rolls back entire multi-tier allocation when one tier has insufficient stock', async () => {
    // VIP has 10, GA has 1. Requesting 2 VIP + 2 GA must roll back VIP too.
    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-rollback',
        mockUserName: 'Rollback User',
        mockUserEmail: 'rollback@example.com',
        paymentMode: 'success',
        items: [
          { ticketTierId: vipTierId, quantity: 2 },
          { ticketTierId: gaTierId, quantity: 2 },
        ],
      })
      .expect(409);

    const [vipTier] = await db
      .select()
      .from(schema.ticketTiers)
      .where(eq(schema.ticketTiers.id, vipTierId));
    expect(vipTier.availableQuantity).toBe(10);

    const allBookings = await db.select().from(schema.bookings);
    expect(allBookings).toHaveLength(0);
    await assertInventoryInvariant();
  });

  it('rolls back inventory on simulated payment decline and allows subsequent booking', async () => {
    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-pay-fail',
        mockUserName: 'Pay Fail',
        mockUserEmail: 'payfail@example.com',
        paymentMode: 'decline',
        items: [{ ticketTierId: gaTierId, quantity: 1 }],
      })
      .expect(402);

    const [gaAfterDecline] = await db
      .select()
      .from(schema.ticketTiers)
      .where(eq(schema.ticketTiers.id, gaTierId));
    expect(gaAfterDecline.availableQuantity).toBe(1);

    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({
        concertId,
        mockUserId: 'user-pay-fail',
        mockUserName: 'Pay Fail',
        mockUserEmail: 'payfail@example.com',
        paymentMode: 'success',
        items: [{ ticketTierId: gaTierId, quantity: 1 }],
      })
      .expect(201);

    await assertInventoryInvariant();
  });

  it('enforces idempotent replay under concurrent duplicate keys and rejects payload mismatch', async () => {
    const sharedKey = randomUUID();
    const payload = {
      concertId,
      mockUserId: 'user-idem',
      mockUserName: 'Idem User',
      mockUserEmail: 'idem@example.com',
      paymentMode: 'success',
      items: [{ ticketTierId: vipTierId, quantity: 2 }],
    };

    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(httpServer).post('/api/bookings').set('Idempotency-Key', sharedKey).send(payload),
      ),
    );

    for (const res of concurrent) {
      expect(res.status).toBe(201);
    }

    const refs = new Set(
      concurrent.map(
        (r) => (r.body as { booking: { bookingReference: string } }).booking.bookingReference,
      ),
    );
    expect(refs.size).toBe(1);

    // Sequential replay with same key & payload returns idempotentReplay: true
    const replayRes = await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', sharedKey)
      .send(payload)
      .expect(201);
    expect((replayRes.body as { idempotentReplay: boolean }).idempotentReplay).toBe(true);

    // Same key with different payload is rejected with 409 Conflict
    await request(httpServer)
      .post('/api/bookings')
      .set('Idempotency-Key', sharedKey)
      .send({
        ...payload,
        items: [{ ticketTierId: vipTierId, quantity: 3 }],
      })
      .expect(409);

    const [vipTier] = await db
      .select()
      .from(schema.ticketTiers)
      .where(eq(schema.ticketTiers.id, vipTierId));
    expect(vipTier.availableQuantity).toBe(8);
    await assertInventoryInvariant();
  });
});
