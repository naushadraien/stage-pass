import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  ConcertDetailResponse,
  ConcertsListResponse,
  ConcertTicketsResponse,
} from '@repo/contracts';
import {
  ApiErrorSwaggerModel,
  ConcertDetailSwaggerModel,
  ConcertsListSwaggerModel,
  ConcertTicketsSwaggerModel,
} from '../../common/swagger/api-schemas';
import { ConcertsService } from './concerts.service';

@ApiTags('concerts')
@Controller('concerts')
export class ConcertsController {
  constructor(private readonly concertsService: ConcertsService) {}

  @Get()
  @ApiOperation({ summary: 'List all concerts and their ticket tier availability' })
  @ApiOkResponse({
    description: 'List of concerts with ticket tiers and live remaining quantities',
    type: ConcertsListSwaggerModel,
  })
  async listConcerts(): Promise<ConcertsListResponse> {
    return this.concertsService.listConcerts();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get concert details and ticket tier availability by ID' })
  @ApiParam({
    name: 'id',
    description: 'Concert UUID',
    example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7',
  })
  @ApiOkResponse({
    description: 'Concert details with ticket tiers',
    type: ConcertDetailSwaggerModel,
  })
  @ApiNotFoundResponse({
    description: 'Concert not found',
    type: ApiErrorSwaggerModel,
    example: {
      statusCode: 404,
      code: 'CONCERT_NOT_FOUND',
      message: 'Concert with id "b3ab5625-3c72-483c-900a-c3c67f844aa7" was not found',
      timestamp: '2026-12-12T01:30:00.000Z',
      path: '/api/concerts/b3ab5625-3c72-483c-900a-c3c67f844aa7',
    },
  })
  async getConcert(@Param('id', ParseUUIDPipe) id: string): Promise<ConcertDetailResponse> {
    return this.concertsService.getConcertById(id);
  }

  @Get(':id/tickets')
  @ApiOperation({ summary: 'Get ticket tiers and remaining quantities for a concert' })
  @ApiParam({
    name: 'id',
    description: 'Concert UUID',
    example: 'b3ab5625-3c72-483c-900a-c3c67f844aa7',
  })
  @ApiOkResponse({
    description: 'Ticket tiers for the concert in USD',
    type: ConcertTicketsSwaggerModel,
  })
  @ApiNotFoundResponse({
    description: 'Concert not found',
    type: ApiErrorSwaggerModel,
    example: {
      statusCode: 404,
      code: 'CONCERT_NOT_FOUND',
      message: 'Concert with id "b3ab5625-3c72-483c-900a-c3c67f844aa7" was not found',
      timestamp: '2026-12-12T01:30:00.000Z',
      path: '/api/concerts/b3ab5625-3c72-483c-900a-c3c67f844aa7',
    },
  })
  async getConcertTickets(@Param('id', ParseUUIDPipe) id: string): Promise<ConcertTicketsResponse> {
    return this.concertsService.getConcertTickets(id);
  }
}
