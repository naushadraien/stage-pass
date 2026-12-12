import { z } from 'zod';
import { MAX_TICKETS_PER_TIER, MockPaymentModeSchema, TierCodeSchema } from './common';
import { ConcertBaseSchema } from './concerts';

export const BookingItemInputSchema = z.object({
  ticketTierId: z.string().uuid({ message: 'Valid ticket tier ID is required' }),
  quantity: z
    .number()
    .int({ message: 'Quantity must be a whole number' })
    .min(1, { message: 'Quantity must be at least 1' })
    .max(MAX_TICKETS_PER_TIER, {
      message: `Maximum ${MAX_TICKETS_PER_TIER} tickets allowed per tier per booking`,
    }),
});
export type BookingItemInput = z.infer<typeof BookingItemInputSchema>;

export const CreateBookingRequestSchema = z.object({
  concertId: z.string().uuid({ message: 'Valid concert ID is required' }),
  mockUserId: z.string().trim().min(1, 'User ID is required').max(100),
  mockUserName: z.string().trim().min(1, 'Name is required').max(150),
  mockUserEmail: z.string().trim().email('Valid email is required').max(200),
  paymentMode: MockPaymentModeSchema.default('success'),
  items: z
    .array(BookingItemInputSchema)
    .min(1, { message: 'Select at least one ticket tier' })
    .max(10)
    .refine(
      (items) => {
        const ids = items.map((item) => item.ticketTierId);
        return new Set(ids).size === ids.length;
      },
      { message: 'Duplicate ticket tiers are not allowed in a single booking' },
    ),
});
export type CreateBookingRequest = z.infer<typeof CreateBookingRequestSchema>;

export const BookingItemResponseSchema = z.object({
  id: z.string().uuid(),
  ticketTierId: z.string().uuid(),
  tierCode: TierCodeSchema,
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int().positive(),
  subtotalCents: z.number().int().positive(),
});
export type BookingItemResponse = z.infer<typeof BookingItemResponseSchema>;

export const BookingResponseSchema = z.object({
  id: z.string().uuid(),
  bookingReference: z.string(),
  concertId: z.string().uuid(),
  mockUserId: z.string(),
  mockUserName: z.string(),
  mockUserEmail: z.string(),
  status: z.literal('CONFIRMED'),
  paymentStatus: z.literal('SUCCEEDED'),
  totalCents: z.number().int().positive(),
  currency: z.literal('USD'),
  createdAt: z.string().datetime(),
  items: z.array(BookingItemResponseSchema),
});
export type BookingResponse = z.infer<typeof BookingResponseSchema>;

export const CreateBookingResponseSchema = z.object({
  booking: BookingResponseSchema,
  idempotentReplay: z.boolean(),
});
export type CreateBookingResponse = z.infer<typeof CreateBookingResponseSchema>;

export const GetBookingResponseSchema = z.object({
  booking: BookingResponseSchema,
  concert: ConcertBaseSchema,
});
export type GetBookingResponse = z.infer<typeof GetBookingResponseSchema>;
