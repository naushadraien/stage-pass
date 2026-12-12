import 'dotenv/config';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const SEED_CONCERTS = [
  {
    slug: 'aurora-world-tour-2026',
    title: 'Aurora World Tour — Global Finale',
    artist: 'Luna & The Echoes',
    venue: 'Horizon Dome Arena',
    city: 'Los Angeles',
    country: 'United States',
    startsAt: new Date('2026-12-20T20:00:00.000Z'),
    description:
      'An immersive stadium experience featuring full-orchestra electronic arrangements, 360-degree stage production, and special guest appearances.',
    tiers: [
      {
        tierCode: 'VIP',
        name: 'VIP Lounge & Backstage Pass',
        description:
          'Priority entry, exclusive lounge access, commemorative pass, and best-in-house sightlines.',
        priceCents: 10_000, // $100.00
        totalQuantity: 25,
      },
      {
        tierCode: 'FRONT_ROW',
        name: 'Front Row Pit',
        description: 'Standing-room access directly in front of the main stage.',
        priceCents: 5_000, // $50.00
        totalQuantity: 100,
      },
      {
        tierCode: 'GA',
        name: 'General Admission',
        description: 'Standard stadium bowl and floor general admission access.',
        priceCents: 1_000, // $10.00
        totalQuantity: 500,
      },
    ],
  },
  {
    slug: 'midnight-symphony-live',
    title: 'Midnight Symphony Live',
    artist: 'The Velvet Strings',
    venue: 'Royal Meridian Hall',
    city: 'London',
    country: 'United Kingdom',
    startsAt: new Date('2027-01-15T19:30:00.000Z'),
    description:
      'A candlelit contemporary classical performance blending film scores and modern ambient compositions.',
    tiers: [
      {
        tierCode: 'VIP',
        name: 'VIP Box Seating',
        description: 'Private balcony box with complimentary refreshments and early doors.',
        priceCents: 10_000, // $100.00
        totalQuantity: 12,
      },
      {
        tierCode: 'FRONT_ROW',
        name: 'Front Row Orchestra',
        description: 'First three rows of the orchestra stalls.',
        priceCents: 5_000, // $50.00
        totalQuantity: 40,
      },
      {
        tierCode: 'GA',
        name: 'General Admission',
        description: 'Upper circle and rear stalls seating.',
        priceCents: 1_000, // $10.00
        totalQuantity: 200,
      },
    ],
  },
];

/**
 * Idempotent, non-destructive seed script.
 * Inserts sample concerts and ticket tiers if they do not exist yet.
 * Never overwrites `availableQuantity` on existing tiers so booked inventory is preserved.
 */
export async function seedDatabase(databaseUrl?: string): Promise<void> {
  const url =
    databaseUrl ||
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:5432/concert_booking';

  const pool = new Pool({ connectionString: url });
  try {
    const db = drizzle(pool, { schema });

    for (const concertInput of SEED_CONCERTS) {
      let [existingConcert] = await db
        .select()
        .from(schema.concerts)
        .where(eq(schema.concerts.slug, concertInput.slug))
        .limit(1);

      if (!existingConcert) {
        const [inserted] = await db
          .insert(schema.concerts)
          .values({
            slug: concertInput.slug,
            title: concertInput.title,
            artist: concertInput.artist,
            venue: concertInput.venue,
            city: concertInput.city,
            country: concertInput.country,
            startsAt: concertInput.startsAt,
            description: concertInput.description,
          })
          .onConflictDoNothing()
          .returning();

        if (inserted) {
          existingConcert = inserted;
        } else {
          [existingConcert] = await db
            .select()
            .from(schema.concerts)
            .where(eq(schema.concerts.slug, concertInput.slug))
            .limit(1);
        }
      }

      if (!existingConcert) {
        throw new Error(`Failed to resolve seeded concert: ${concertInput.slug}`);
      }

      for (const tierInput of concertInput.tiers) {
        const [existingTier] = await db
          .select()
          .from(schema.ticketTiers)
          .where(
            and(
              eq(schema.ticketTiers.concertId, existingConcert.id),
              eq(schema.ticketTiers.tierCode, tierInput.tierCode),
            ),
          )
          .limit(1);

        if (!existingTier) {
          await db
            .insert(schema.ticketTiers)
            .values({
              concertId: existingConcert.id,
              tierCode: tierInput.tierCode,
              name: tierInput.name,
              description: tierInput.description,
              priceCents: tierInput.priceCents,
              totalQuantity: tierInput.totalQuantity,
              availableQuantity: tierInput.totalQuantity,
            })
            .onConflictDoNothing();
        }
      }
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Database seeded successfully (idempotent).');
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error('Database seed failed:', err);
      process.exit(1);
    });
}
