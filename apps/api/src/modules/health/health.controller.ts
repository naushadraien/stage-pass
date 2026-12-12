import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthResponse } from '@repo/contracts';
import { Pool } from 'pg';
import { HealthSwaggerModel } from '../../common/swagger/api-schemas';
import { PG_POOL } from '../../database/database.module';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  @Get()
  @ApiOperation({ summary: 'Check API and PostgreSQL readiness' })
  @ApiOkResponse({ description: 'Health check result', type: HealthSwaggerModel })
  async getHealth(): Promise<HealthResponse> {
    let database: 'up' | 'down' = 'down';
    try {
      await this.pool.query('SELECT 1');
      database = 'up';
    } catch {
      database = 'down';
    }

    return {
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
