import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const concerts = pgTable('concerts', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: varchar('slug', { length: 120 }).notNull().unique(),
  title: varchar('title', { length: 200 }).notNull(),
  artist: varchar('artist', { length: 200 }).notNull(),
  venue: varchar('venue', { length: 200 }).notNull(),
  city: varchar('city', { length: 120 }).notNull(),
  country: varchar('country', { length: 120 }).notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
});

export const ticketTiers = pgTable(
  'ticket_tiers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    concertId: uuid('concert_id')
      .notNull()
      .references(() => concerts.id, { onDelete: 'cascade' }),
    tierCode: varchar('tier_code', { length: 32 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description').notNull(),
    priceCents: integer('price_cents').notNull(),
    totalQuantity: integer('total_quantity').notNull(),
    availableQuantity: integer('available_quantity').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ticket_tiers_concert_tier_idx').on(table.concertId, table.tierCode),
    index('ticket_tiers_concert_id_idx').on(table.concertId),
    check('ticket_tiers_price_positive', sql`${table.priceCents} > 0`),
    check('ticket_tiers_total_non_negative', sql`${table.totalQuantity} >= 0`),
    // Critical DB-level invariant: inventory can never go negative or exceed total capacity
    check(
      'ticket_tiers_available_bounds',
      sql`${table.availableQuantity} >= 0 AND ${table.availableQuantity} <= ${table.totalQuantity}`,
    ),
  ],
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookingReference: varchar('booking_reference', { length: 32 }).notNull().unique(),
    concertId: uuid('concert_id')
      .notNull()
      .references(() => concerts.id, { onDelete: 'restrict' }),
    mockUserId: varchar('mock_user_id', { length: 100 }).notNull(),
    mockUserName: varchar('mock_user_name', { length: 150 }).notNull(),
    mockUserEmail: varchar('mock_user_email', { length: 200 }).notNull(),
    status: varchar('status', { length: 32 }).notNull(),
    paymentStatus: varchar('payment_status', { length: 32 }).notNull(),
    totalCents: integer('total_cents').notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    index('bookings_concert_id_idx').on(table.concertId),
    index('bookings_mock_user_id_idx').on(table.mockUserId),
    check('bookings_total_positive', sql`${table.totalCents} > 0`),
  ],
);

export const bookingItems = pgTable(
  'booking_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    ticketTierId: uuid('ticket_tier_id')
      .notNull()
      .references(() => ticketTiers.id, { onDelete: 'restrict' }),
    tierCode: varchar('tier_code', { length: 32 }).notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    subtotalCents: integer('subtotal_cents').notNull(),
  },
  (table) => [
    uniqueIndex('booking_items_booking_tier_idx').on(table.bookingId, table.ticketTierId),
    index('booking_items_ticket_tier_id_idx').on(table.ticketTierId),
    check('booking_items_quantity_positive', sql`${table.quantity} > 0`),
    check('booking_items_unit_price_positive', sql`${table.unitPriceCents} > 0`),
    check('booking_items_subtotal_positive', sql`${table.subtotalCents} > 0`),
  ],
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    scope: varchar('scope', { length: 160 }).notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'cascade' }),
    responseStatus: integer('response_status'),
    responseBody: jsonb('response_body'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('idempotency_keys_scope_key_idx').on(table.scope, table.idempotencyKey)],
);

export type ConcertRow = typeof concerts.$inferSelect;
export type TicketTierRow = typeof ticketTiers.$inferSelect;
export type BookingRow = typeof bookings.$inferSelect;
export type BookingItemRow = typeof bookingItems.$inferSelect;
export type IdempotencyKeyRow = typeof idempotencyKeys.$inferSelect;
