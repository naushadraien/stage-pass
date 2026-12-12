import {
  ConcertDetailResponseSchema,
  ConcertsListResponseSchema,
  ConcertSummary,
  GetBookingResponse,
  GetBookingResponseSchema,
} from '@repo/contracts';

const SERVER_API_URL = process.env.API_URL || 'http://localhost:4000';

export async function fetchConcertsServer(): Promise<ConcertSummary[]> {
  const response = await fetch(`${SERVER_API_URL}/api/concerts`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to load concerts (HTTP ${response.status})`);
  }

  const data: unknown = await response.json();
  return ConcertsListResponseSchema.parse(data).concerts;
}

export async function fetchConcertByIdServer(id: string): Promise<ConcertSummary | null> {
  const response = await fetch(`${SERVER_API_URL}/api/concerts/${encodeURIComponent(id)}`, {
    cache: 'no-store',
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to load concert (HTTP ${response.status})`);
  }

  const data: unknown = await response.json();
  return ConcertDetailResponseSchema.parse(data).concert;
}

export async function fetchBookingByIdServer(id: string): Promise<GetBookingResponse | null> {
  const response = await fetch(`${SERVER_API_URL}/api/bookings/${encodeURIComponent(id)}`, {
    cache: 'no-store',
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to load booking (HTTP ${response.status})`);
  }

  const data: unknown = await response.json();
  return GetBookingResponseSchema.parse(data);
}
