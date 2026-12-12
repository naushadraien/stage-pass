import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { and, eq, gte, sql } from 'drizzle-orm';
import {
  BookingItemResponse,
  BookingResponse,
  CreateBookingRequest,
  CreateBookingResponse,
  GetBookingResponse,
  TierCode,
} from '@repo/contracts';
import { DRIZZLE_DB, DrizzleDb } from '../../database/database.module';
import {
  bookingItems,
  bookings,
  concerts,
  idempotencyKeys,
  ticketTiers,
} from '../../database/schema';
import { PaymentsService } from '../payments/payments.service';

@Injectable()
export class BookingsService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDb,
    private readonly paymentsService: PaymentsService,
  ) {}

  /**
   * Produces a deterministic SHA-256 fingerprint of the booking request.
   * Items are sorted by ticketTierId so equivalent multi-tier payloads
   * produce the exact same hash regardless of client array order.
   */
  private computeRequestHash(dto: CreateBookingRequest): string {
    const canonical = {
      concertId: dto.concertId,
      mockUserId: dto.mockUserId,
      mockUserName: dto.mockUserName,
      mockUserEmail: dto.mockUserEmail,
      paymentMode: dto.paymentMode,
      items: [...dto.items]
        .sort((a, b) => a.ticketTierId.localeCompare(b.ticketTierId))
        .map((item) => ({
          ticketTierId: item.ticketTierId,
          quantity: item.quantity,
        })),
    };
    return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  }

  private generateBookingReference(): string {
    return `BK-${randomBytes(4).toString('hex').toUpperCase()}`;
  }

  async createBooking(
    dto: CreateBookingRequest,
    rawIdempotencyKey: string | undefined,
  ): Promise<CreateBookingResponse> {
    const idempotencyKey = rawIdempotencyKey?.trim();
    if (!idempotencyKey || idempotencyKey.length > 128) {
      throw new BadRequestException({
        code: 'INVALID_IDEMPOTENCY_KEY',
        message: 'A valid Idempotency-Key header (1-128 characters) is required',
      });
    }

    const scope = `POST:/api/bookings:${dto.mockUserId}`;
    const requestHash = this.computeRequestHash(dto);

    // Execute the entire idempotency claim, inventory allocation, payment decision,
    // and booking persistence inside a single short PostgreSQL READ COMMITTED transaction.
    return this.db.transaction(async (tx) => {
      // 1. Atomically claim the idempotency key before mutating any inventory.
      // Under PostgreSQL READ COMMITTED, if a concurrent request with the same
      // (scope, idempotencyKey) is in flight, this INSERT blocks until the first
      // transaction commits or rolls back:
      // - If the first commits, ON CONFLICT DO NOTHING returns 0 rows and we replay.
      // - If the first rolls back (stock conflict / payment decline), our INSERT succeeds.
      const [claimed] = await tx
        .insert(idempotencyKeys)
        .values({
          scope,
          idempotencyKey,
          requestHash,
        })
        .onConflictDoNothing({
          target: [idempotencyKeys.scope, idempotencyKeys.idempotencyKey],
        })
        .returning({ id: idempotencyKeys.id });

      if (!claimed) {
        const [existing] = await tx
          .select()
          .from(idempotencyKeys)
          .where(
            and(
              eq(idempotencyKeys.scope, scope),
              eq(idempotencyKeys.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1);

        if (!existing) {
          throw new ConflictException({
            code: 'IDEMPOTENCY_STATE_ERROR',
            message: 'Unable to resolve idempotency record; please retry with a new key',
          });
        }

        if (existing.requestHash !== requestHash) {
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_CONFLICT',
            message: 'Idempotency-Key was already used with a different booking payload',
          });
        }

        if (existing.responseBody) {
          const replayed = existing.responseBody as CreateBookingResponse;
          return {
            booking: replayed.booking,
            idempotentReplay: true,
          };
        }

        throw new ConflictException({
          code: 'IDEMPOTENCY_IN_PROGRESS',
          message: 'A booking with this Idempotency-Key is currently in progress',
        });
      }

      // 2. Verify the target concert exists.
      const [concert] = await tx
        .select({ id: concerts.id })
        .from(concerts)
        .where(eq(concerts.id, dto.concertId))
        .limit(1);

      if (!concert) {
        throw new NotFoundException({
          code: 'CONCERT_NOT_FOUND',
          message: `Concert with id "${dto.concertId}" was not found`,
        });
      }

      // 3. Sort requested tiers deterministically by ticketTierId ascending.
      // This prevents circular lock-wait deadlocks when concurrent multi-tier
      // bookings request overlapping tiers in different orders.
      const sortedItems = [...dto.items].sort((a, b) =>
        a.ticketTierId.localeCompare(b.ticketTierId),
      );

      const allocatedItems: Array<{
        ticketTierId: string;
        tierCode: TierCode;
        quantity: number;
        unitPriceCents: number;
        subtotalCents: number;
      }> = [];

      // 4. Atomic conditional inventory decrement per tier.
      // PostgreSQL acquires a row-level lock on the matched ticket_tiers row,
      // re-evaluates `available_quantity >= quantity` against the latest committed
      // value under READ COMMITTED, and decrements atomically.
      // If any tier fails, throwing rolls back all earlier decrements in this tx.
      for (const item of sortedItems) {
        const [updatedTier] = await tx
          .update(ticketTiers)
          .set({
            availableQuantity: sql`${ticketTiers.availableQuantity} - ${item.quantity}`,
          })
          .where(
            and(
              eq(ticketTiers.id, item.ticketTierId),
              eq(ticketTiers.concertId, dto.concertId),
              gte(ticketTiers.availableQuantity, item.quantity),
            ),
          )
          .returning();

        if (!updatedTier) {
          const [tierRow] = await tx
            .select({
              id: ticketTiers.id,
              name: ticketTiers.name,
              availableQuantity: ticketTiers.availableQuantity,
            })
            .from(ticketTiers)
            .where(
              and(eq(ticketTiers.id, item.ticketTierId), eq(ticketTiers.concertId, dto.concertId)),
            )
            .limit(1);

          if (!tierRow) {
            throw new BadRequestException({
              code: 'INVALID_TICKET_TIER',
              message: `Ticket tier "${item.ticketTierId}" does not belong to this concert`,
            });
          }

          throw new ConflictException({
            code: 'INSUFFICIENT_INVENTORY',
            message: `Not enough tickets available for ${tierRow.name}. Requested ${item.quantity}, remaining ${tierRow.availableQuantity}.`,
          });
        }

        // 5. Authoritative server-side pricing from the updated DB row.
        const unitPriceCents = updatedTier.priceCents;
        const subtotalCents = unitPriceCents * item.quantity;

        allocatedItems.push({
          ticketTierId: updatedTier.id,
          tierCode: updatedTier.tierCode as TierCode,
          quantity: item.quantity,
          unitPriceCents,
          subtotalCents,
        });
      }

      const totalCents = allocatedItems.reduce((sum, item) => sum + item.subtotalCents, 0);

      // 6. Deterministic simulated payment decision.
      // Throwing on decline rolls back all inventory updates and releases the idempotency key.
      const paymentResult = this.paymentsService.processPayment({
        amountCents: totalCents,
        currency: 'USD',
        mode: dto.paymentMode,
        mockUserId: dto.mockUserId,
      });

      if (paymentResult.status === 'DECLINED') {
        throw new HttpException(
          {
            code: 'PAYMENT_DECLINED',
            message: paymentResult.reason,
          },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }

      // 7. Persist booking, booking items, and finalize the idempotency record.
      const [insertedBooking] = await tx
        .insert(bookings)
        .values({
          bookingReference: this.generateBookingReference(),
          concertId: dto.concertId,
          mockUserId: dto.mockUserId,
          mockUserName: dto.mockUserName,
          mockUserEmail: dto.mockUserEmail,
          status: 'CONFIRMED',
          paymentStatus: 'SUCCEEDED',
          totalCents,
          currency: 'USD',
        })
        .returning();

      const insertedItems = await tx
        .insert(bookingItems)
        .values(
          allocatedItems.map((item) => ({
            bookingId: insertedBooking.id,
            ticketTierId: item.ticketTierId,
            tierCode: item.tierCode,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
            subtotalCents: item.subtotalCents,
          })),
        )
        .returning();

      const responseItems: BookingItemResponse[] = insertedItems.map((row) => ({
        id: row.id,
        ticketTierId: row.ticketTierId,
        tierCode: row.tierCode as TierCode,
        quantity: row.quantity,
        unitPriceCents: row.unitPriceCents,
        subtotalCents: row.subtotalCents,
      }));

      const bookingResponse: BookingResponse = {
        id: insertedBooking.id,
        bookingReference: insertedBooking.bookingReference,
        concertId: insertedBooking.concertId,
        mockUserId: insertedBooking.mockUserId,
        mockUserName: insertedBooking.mockUserName,
        mockUserEmail: insertedBooking.mockUserEmail,
        status: 'CONFIRMED',
        paymentStatus: 'SUCCEEDED',
        totalCents: insertedBooking.totalCents,
        currency: 'USD',
        createdAt: insertedBooking.createdAt.toISOString(),
        items: responseItems,
      };

      const resultPayload: CreateBookingResponse = {
        booking: bookingResponse,
        idempotentReplay: false,
      };

      await tx
        .update(idempotencyKeys)
        .set({
          bookingId: insertedBooking.id,
          responseStatus: HttpStatus.CREATED,
          responseBody: resultPayload,
        })
        .where(eq(idempotencyKeys.id, claimed.id));

      return resultPayload;
    });
  }

  async getBookingById(bookingId: string): Promise<GetBookingResponse> {
    const [bookingRow] = await this.db
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);

    if (!bookingRow) {
      throw new NotFoundException({
        code: 'BOOKING_NOT_FOUND',
        message: `Booking with id "${bookingId}" was not found`,
      });
    }

    const [concertRow] = await this.db
      .select()
      .from(concerts)
      .where(eq(concerts.id, bookingRow.concertId))
      .limit(1);

    if (!concertRow) {
      throw new NotFoundException({
        code: 'CONCERT_NOT_FOUND',
        message: `Concert for booking "${bookingId}" was not found`,
      });
    }

    const itemRows = await this.db
      .select()
      .from(bookingItems)
      .where(eq(bookingItems.bookingId, bookingRow.id));

    return {
      booking: {
        id: bookingRow.id,
        bookingReference: bookingRow.bookingReference,
        concertId: bookingRow.concertId,
        mockUserId: bookingRow.mockUserId,
        mockUserName: bookingRow.mockUserName,
        mockUserEmail: bookingRow.mockUserEmail,
        status: 'CONFIRMED',
        paymentStatus: 'SUCCEEDED',
        totalCents: bookingRow.totalCents,
        currency: 'USD',
        createdAt: bookingRow.createdAt.toISOString(),
        items: itemRows.map((item) => ({
          id: item.id,
          ticketTierId: item.ticketTierId,
          tierCode: item.tierCode as TierCode,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          subtotalCents: item.subtotalCents,
        })),
      },
      concert: {
        id: concertRow.id,
        slug: concertRow.slug,
        title: concertRow.title,
        artist: concertRow.artist,
        venue: concertRow.venue,
        city: concertRow.city,
        country: concertRow.country,
        startsAt: concertRow.startsAt.toISOString(),
        description: concertRow.description,
      },
    };
  }
}
