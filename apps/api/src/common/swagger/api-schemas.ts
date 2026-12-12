import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiErrorSwaggerModel {
  @ApiProperty({ example: 409 })
  statusCode!: number;

  @ApiProperty({ example: 'INSUFFICIENT_INVENTORY' })
  code!: string;

  @ApiProperty({
    example: 'Not enough tickets available for VIP Lounge. Requested 2, remaining 1.',
  })
  message!: string;

  @ApiPropertyOptional({
    example: { fieldErrors: { items: ['Select at least one ticket tier'] } },
  })
  details?: unknown;

  @ApiProperty({ example: '2026-12-12T01:30:00.000Z' })
  timestamp!: string;

  @ApiPropertyOptional({ example: '/api/bookings' })
  path?: string;
}

export class HealthSwaggerModel {
  @ApiProperty({ enum: ['ok', 'degraded'], example: 'ok' })
  status!: 'ok' | 'degraded';

  @ApiProperty({ enum: ['up', 'down'], example: 'up' })
  database!: 'up' | 'down';

  @ApiProperty({ example: '2026-12-12T01:30:00.000Z' })
  timestamp!: string;
}

export class TicketTierSwaggerModel {
  @ApiProperty({ format: 'uuid', example: 'a7c1f9c2-4d3a-4b11-9c2a-1a2b3c4d5e6f' })
  id!: string;

  @ApiProperty({ format: 'uuid', example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7' })
  concertId!: string;

  @ApiProperty({ enum: ['VIP', 'FRONT_ROW', 'GA'], example: 'VIP' })
  tierCode!: string;

  @ApiProperty({ example: 'VIP Lounge & Backstage Pass' })
  name!: string;

  @ApiProperty({
    example:
      'Priority entry, exclusive lounge access, commemorative pass, and best-in-house sightlines.',
  })
  description!: string;

  @ApiProperty({ example: 10000, description: 'Price in integer USD cents ($100.00 = 10000)' })
  priceCents!: number;

  @ApiProperty({ example: 25 })
  totalQuantity!: number;

  @ApiProperty({ example: 24 })
  availableQuantity!: number;

  @ApiProperty({ example: false })
  isSoldOut!: boolean;
}

export class ConcertBaseSwaggerModel {
  @ApiProperty({ format: 'uuid', example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7' })
  id!: string;

  @ApiProperty({ example: 'aurora-world-tour-2026' })
  slug!: string;

  @ApiProperty({ example: 'Aurora World Tour — Global Finale' })
  title!: string;

  @ApiProperty({ example: 'Luna & The Echoes' })
  artist!: string;

  @ApiProperty({ example: 'Horizon Dome Arena' })
  venue!: string;

  @ApiProperty({ example: 'Los Angeles' })
  city!: string;

  @ApiProperty({ example: 'United States' })
  country!: string;

  @ApiProperty({ format: 'date-time', example: '2026-12-20T20:00:00.000Z' })
  startsAt!: string;

  @ApiProperty({
    example:
      'An immersive stadium experience featuring full-orchestra electronic arrangements, 360-degree stage production, and special guest appearances.',
  })
  description!: string;
}

export class ConcertSummarySwaggerModel extends ConcertBaseSwaggerModel {
  @ApiProperty({ type: () => [TicketTierSwaggerModel] })
  tiers!: TicketTierSwaggerModel[];
}

export class ConcertsListSwaggerModel {
  @ApiProperty({ type: () => [ConcertSummarySwaggerModel] })
  concerts!: ConcertSummarySwaggerModel[];
}

export class ConcertDetailSwaggerModel {
  @ApiProperty({ type: () => ConcertSummarySwaggerModel })
  concert!: ConcertSummarySwaggerModel;
}

export class ConcertTicketsSwaggerModel {
  @ApiProperty({ format: 'uuid', example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7' })
  concertId!: string;

  @ApiProperty({ enum: ['USD'], example: 'USD' })
  currency!: 'USD';

  @ApiProperty({ type: () => [TicketTierSwaggerModel] })
  tiers!: TicketTierSwaggerModel[];
}

export class BookingItemInputSwaggerModel {
  @ApiProperty({
    format: 'uuid',
    example: 'a7c1f9c2-4d3a-4b11-9c2a-1a2b3c4d5e6f',
    description: 'UUID of a ticket tier belonging to the target concert',
  })
  ticketTierId!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 10,
    example: 2,
    description: 'Whole number of tickets to book (1 to 10 per tier)',
  })
  quantity!: number;
}

export class CreateBookingBodySwaggerModel {
  @ApiProperty({
    format: 'uuid',
    example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7',
    description: 'Target concert UUID',
  })
  concertId!: string;

  @ApiProperty({ example: 'user-us-alex', description: 'Mocked attendee identifier' })
  mockUserId!: string;

  @ApiProperty({ example: 'Alex Rivera' })
  mockUserName!: string;

  @ApiProperty({ format: 'email', example: 'alex.rivera@example.com' })
  mockUserEmail!: string;

  @ApiProperty({
    enum: ['success', 'decline'],
    default: 'success',
    example: 'success',
    description: 'Deterministic payment simulator outcome',
  })
  paymentMode!: 'success' | 'decline';

  @ApiProperty({
    type: () => [BookingItemInputSwaggerModel],
    example: [
      { ticketTierId: 'a7c1f9c2-4d3a-4b11-9c2a-1a2b3c4d5e6f', quantity: 1 },
      { ticketTierId: 'c9d2e4f1-8b21-4c32-a111-9f8e7d6c5b4a', quantity: 2 },
    ],
  })
  items!: BookingItemInputSwaggerModel[];
}

export class BookingItemResponseSwaggerModel {
  @ApiProperty({ format: 'uuid', example: 'e4d5f6a7-1111-4222-8333-444455556666' })
  id!: string;

  @ApiProperty({ format: 'uuid', example: 'a7c1f9c2-4d3a-4b11-9c2a-1a2b3c4d5e6f' })
  ticketTierId!: string;

  @ApiProperty({ enum: ['VIP', 'FRONT_ROW', 'GA'], example: 'VIP' })
  tierCode!: string;

  @ApiProperty({ example: 1 })
  quantity!: number;

  @ApiProperty({ example: 10000 })
  unitPriceCents!: number;

  @ApiProperty({ example: 10000 })
  subtotalCents!: number;
}

export class BookingResponseSwaggerModel {
  @ApiProperty({ format: 'uuid', example: '83f4ea3a-f228-4869-a815-16128e50ff94' })
  id!: string;

  @ApiProperty({ example: 'BK-D7511EF7' })
  bookingReference!: string;

  @ApiProperty({ format: 'uuid', example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7' })
  concertId!: string;

  @ApiProperty({ example: 'user-us-alex' })
  mockUserId!: string;

  @ApiProperty({ example: 'Alex Rivera' })
  mockUserName!: string;

  @ApiProperty({ example: 'alex.rivera@example.com' })
  mockUserEmail!: string;

  @ApiProperty({ enum: ['CONFIRMED'], example: 'CONFIRMED' })
  status!: 'CONFIRMED';

  @ApiProperty({ enum: ['SUCCEEDED'], example: 'SUCCEEDED' })
  paymentStatus!: 'SUCCEEDED';

  @ApiProperty({ example: 12000, description: 'Authoritative server total in USD cents' })
  totalCents!: number;

  @ApiProperty({ enum: ['USD'], example: 'USD' })
  currency!: 'USD';

  @ApiProperty({ format: 'date-time', example: '2026-12-12T01:30:00.000Z' })
  createdAt!: string;

  @ApiProperty({ type: () => [BookingItemResponseSwaggerModel] })
  items!: BookingItemResponseSwaggerModel[];
}

export class CreateBookingResponseSwaggerModel {
  @ApiProperty({ type: () => BookingResponseSwaggerModel })
  booking!: BookingResponseSwaggerModel;

  @ApiProperty({
    example: false,
    description: 'True when the response was replayed from a prior identical Idempotency-Key',
  })
  idempotentReplay!: boolean;
}

export class GetBookingResponseSwaggerModel {
  @ApiProperty({ type: () => BookingResponseSwaggerModel })
  booking!: BookingResponseSwaggerModel;

  @ApiProperty({ type: () => ConcertBaseSwaggerModel })
  concert!: ConcertBaseSwaggerModel;
}
