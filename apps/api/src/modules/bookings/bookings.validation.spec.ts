import { CreateBookingRequestSchema, MAX_TICKETS_PER_TIER } from '@repo/contracts';

describe('CreateBookingRequestSchema validation', () => {
  const validConcertId = '11111111-1111-4111-8111-111111111111';
  const validTierId1 = '22222222-2222-4222-8222-222222222222';
  const validTierId2 = '33333333-3333-4333-8333-333333333333';

  it('accepts valid multi-tier booking input', () => {
    const parsed = CreateBookingRequestSchema.safeParse({
      concertId: validConcertId,
      mockUserId: 'user-us-alex',
      mockUserName: 'Alex Rivera',
      mockUserEmail: 'alex.rivera@example.com',
      paymentMode: 'success',
      items: [
        { ticketTierId: validTierId1, quantity: 2 },
        { ticketTierId: validTierId2, quantity: 1 },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects empty items', () => {
    const parsed = CreateBookingRequestSchema.safeParse({
      concertId: validConcertId,
      mockUserId: 'user-us-alex',
      mockUserName: 'Alex Rivera',
      mockUserEmail: 'alex.rivera@example.com',
      items: [],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects zero, negative, fractional, and excessive quantities', () => {
    for (const qty of [0, -1, 1.5, MAX_TICKETS_PER_TIER + 1]) {
      const parsed = CreateBookingRequestSchema.safeParse({
        concertId: validConcertId,
        mockUserId: 'user-us-alex',
        mockUserName: 'Alex Rivera',
        mockUserEmail: 'alex.rivera@example.com',
        items: [{ ticketTierId: validTierId1, quantity: qty }],
      });
      expect(parsed.success).toBe(false);
    }
  });

  it('rejects duplicate ticketTierId entries', () => {
    const parsed = CreateBookingRequestSchema.safeParse({
      concertId: validConcertId,
      mockUserId: 'user-us-alex',
      mockUserName: 'Alex Rivera',
      mockUserEmail: 'alex.rivera@example.com',
      items: [
        { ticketTierId: validTierId1, quantity: 1 },
        { ticketTierId: validTierId1, quantity: 2 },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
