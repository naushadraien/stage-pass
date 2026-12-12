import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateBookingResponse, GetBookingResponse } from '@repo/contracts';
import { Request } from 'express';
import {
  ApiErrorSwaggerModel,
  CreateBookingBodySwaggerModel,
  CreateBookingResponseSwaggerModel,
  GetBookingResponseSwaggerModel,
} from '../../common/swagger/api-schemas';
import { CreateBookingDto } from './bookings.dto';
import { BookingsService } from './bookings.service';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a concert ticket booking atomically with idempotency protection',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Unique key per logical checkout attempt (1-128 characters, e.g. UUID v4)',
    schema: { type: 'string', example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479' },
  })
  @ApiBody({
    type: CreateBookingBodySwaggerModel,
    examples: {
      multiTierSuccess: {
        summary: 'Multi-tier booking (Approved)',
        value: {
          concertId: 'b3ab5625-3c72-483c-900a-c3c67f844aa7',
          mockUserId: 'user-us-alex',
          mockUserName: 'Alex Rivera',
          mockUserEmail: 'alex.rivera@example.com',
          paymentMode: 'success',
          items: [
            { ticketTierId: 'a7c1f9c2-4d3a-4b11-9c2a-1a2b3c4d5e6f', quantity: 1 },
            { ticketTierId: 'c9d2e4f1-8b21-4c32-a111-9f8e7d6c5b4a', quantity: 2 },
          ],
        },
      },
      simulatedDecline: {
        summary: 'Simulated payment decline (Rolls back stock)',
        value: {
          concertId: 'b3ab5625-3c72-483c-900a-c3c67f844aa7',
          mockUserId: 'user-uk-priya',
          mockUserName: 'Priya Patel',
          mockUserEmail: 'priya.patel@example.co.uk',
          paymentMode: 'decline',
          items: [{ ticketTierId: 'a7c1f9c2-4d3a-4b11-9c2a-1a2b3c4d5e6f', quantity: 1 }],
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Booking confirmed or replayed idempotently',
    type: CreateBookingResponseSwaggerModel,
  })
  @ApiBadRequestResponse({
    description: 'Invalid input or missing Idempotency-Key',
    type: ApiErrorSwaggerModel,
    example: {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: { fieldErrors: { items: ['Select at least one ticket tier'] } },
      timestamp: '2026-12-12T01:30:00.000Z',
      path: '/api/bookings',
    },
  })
  @ApiConflictResponse({
    description: 'Insufficient ticket inventory or conflicting Idempotency-Key reuse',
    type: ApiErrorSwaggerModel,
    example: {
      statusCode: 409,
      code: 'INSUFFICIENT_INVENTORY',
      message: 'Not enough tickets available for VIP Lounge. Requested 2, remaining 1.',
      timestamp: '2026-12-12T01:30:00.000Z',
      path: '/api/bookings',
    },
  })
  @ApiResponse({
    status: HttpStatus.PAYMENT_REQUIRED,
    description: 'Simulated payment declined; inventory unchanged',
    type: ApiErrorSwaggerModel,
    example: {
      statusCode: 402,
      code: 'PAYMENT_DECLINED',
      message: 'Simulated payment was declined by the mock payment processor.',
      timestamp: '2026-12-12T01:30:00.000Z',
      path: '/api/bookings',
    },
  })
  async createBooking(
    @Body() dto: CreateBookingDto,
    @Req() req: Request,
  ): Promise<CreateBookingResponse> {
    const idempotencyKey = req.header('idempotency-key');
    return this.bookingsService.createBooking(dto, idempotencyKey);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get booking confirmation details by ID' })
  @ApiParam({
    name: 'id',
    description: 'Booking UUID',
    example: '83f4ea3a-f228-4869-a815-16128e50ff94',
  })
  @ApiOkResponse({ description: 'Booking details', type: GetBookingResponseSwaggerModel })
  @ApiNotFoundResponse({
    description: 'Booking not found',
    type: ApiErrorSwaggerModel,
    example: {
      statusCode: 404,
      code: 'BOOKING_NOT_FOUND',
      message: 'Booking with id "83f4ea3a-f228-4869-a815-16128e50ff94" was not found',
      timestamp: '2026-12-12T01:30:00.000Z',
      path: '/api/bookings/83f4ea3a-f228-4869-a815-16128e50ff94',
    },
  })
  async getBooking(@Param('id', ParseUUIDPipe) id: string): Promise<GetBookingResponse> {
    return this.bookingsService.getBookingById(id);
  }
}
