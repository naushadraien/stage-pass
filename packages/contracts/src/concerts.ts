import { z } from 'zod';
import { TierCodeSchema } from './common';

export const TicketTierSchema = z.object({
  id: z.string().uuid(),
  concertId: z.string().uuid(),
  tierCode: TierCodeSchema,
  name: z.string(),
  description: z.string(),
  priceCents: z.number().int().positive(),
  totalQuantity: z.number().int().nonnegative(),
  availableQuantity: z.number().int().nonnegative(),
  isSoldOut: z.boolean(),
});
export type TicketTier = z.infer<typeof TicketTierSchema>;

export const ConcertBaseSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  artist: z.string(),
  venue: z.string(),
  city: z.string(),
  country: z.string(),
  startsAt: z.string().datetime(),
  description: z.string(),
});
export type ConcertBase = z.infer<typeof ConcertBaseSchema>;

export const ConcertSummarySchema = ConcertBaseSchema.extend({
  tiers: z.array(TicketTierSchema),
});
export type ConcertSummary = z.infer<typeof ConcertSummarySchema>;

export const ConcertsListResponseSchema = z.object({
  concerts: z.array(ConcertSummarySchema),
});
export type ConcertsListResponse = z.infer<typeof ConcertsListResponseSchema>;

export const ConcertDetailResponseSchema = z.object({
  concert: ConcertSummarySchema,
});
export type ConcertDetailResponse = z.infer<typeof ConcertDetailResponseSchema>;

export const ConcertTicketsResponseSchema = z.object({
  concertId: z.string().uuid(),
  currency: z.literal('USD'),
  tiers: z.array(TicketTierSchema),
});
export type ConcertTicketsResponse = z.infer<typeof ConcertTicketsResponseSchema>;
