import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { asc, eq, inArray } from 'drizzle-orm';
import {
  ConcertDetailResponse,
  ConcertsListResponse,
  ConcertSummary,
  ConcertTicketsResponse,
  TicketTier,
  TierCode,
} from '@repo/contracts';
import { DRIZZLE_DB, DrizzleDb } from '../../database/database.module';
import { ConcertRow, concerts, TicketTierRow, ticketTiers } from '../../database/schema';

const TIER_ORDER: Record<string, number> = {
  VIP: 0,
  FRONT_ROW: 1,
  GA: 2,
};

export function mapTierRowToContract(row: TicketTierRow): TicketTier {
  return {
    id: row.id,
    concertId: row.concertId,
    tierCode: row.tierCode as TierCode,
    name: row.name,
    description: row.description,
    priceCents: row.priceCents,
    totalQuantity: row.totalQuantity,
    availableQuantity: row.availableQuantity,
    isSoldOut: row.availableQuantity === 0,
  };
}

export function mapConcertRowToContract(
  row: ConcertRow,
  tierRows: TicketTierRow[],
): ConcertSummary {
  const sortedTiers = [...tierRows]
    .sort((a, b) => (TIER_ORDER[a.tierCode] ?? 99) - (TIER_ORDER[b.tierCode] ?? 99))
    .map(mapTierRowToContract);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    artist: row.artist,
    venue: row.venue,
    city: row.city,
    country: row.country,
    startsAt: row.startsAt.toISOString(),
    description: row.description,
    tiers: sortedTiers,
  };
}

@Injectable()
export class ConcertsService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  async listConcerts(): Promise<ConcertsListResponse> {
    const concertRows = await this.db.select().from(concerts).orderBy(asc(concerts.startsAt));
    if (concertRows.length === 0) {
      return { concerts: [] };
    }

    const concertIds = concertRows.map((c) => c.id);
    const allTierRows = await this.db
      .select()
      .from(ticketTiers)
      .where(inArray(ticketTiers.concertId, concertIds));

    const tiersByConcert = new Map<string, TicketTierRow[]>();
    for (const tier of allTierRows) {
      const list = tiersByConcert.get(tier.concertId) ?? [];
      list.push(tier);
      tiersByConcert.set(tier.concertId, list);
    }

    return {
      concerts: concertRows.map((concert) =>
        mapConcertRowToContract(concert, tiersByConcert.get(concert.id) ?? []),
      ),
    };
  }

  async getConcertById(concertId: string): Promise<ConcertDetailResponse> {
    const [concertRow] = await this.db
      .select()
      .from(concerts)
      .where(eq(concerts.id, concertId))
      .limit(1);

    if (!concertRow) {
      throw new NotFoundException({
        code: 'CONCERT_NOT_FOUND',
        message: `Concert with id "${concertId}" was not found`,
      });
    }

    const tierRows = await this.db
      .select()
      .from(ticketTiers)
      .where(eq(ticketTiers.concertId, concertId));

    return {
      concert: mapConcertRowToContract(concertRow, tierRows),
    };
  }

  async getConcertTickets(concertId: string): Promise<ConcertTicketsResponse> {
    const { concert } = await this.getConcertById(concertId);
    return {
      concertId: concert.id,
      currency: 'USD',
      tiers: concert.tiers,
    };
  }
}
