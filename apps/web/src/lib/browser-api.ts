import {
  ApiErrorResponseSchema,
  ConcertTicketsResponse,
  ConcertTicketsResponseSchema,
  CreateBookingRequest,
  CreateBookingResponse,
  CreateBookingResponseSchema,
} from '@repo/contracts';

const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export class ApiRequestError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiRequestError> {
  try {
    const raw: unknown = await response.json();
    const parsed = ApiErrorResponseSchema.safeParse(raw);
    if (parsed.success) {
      return new ApiRequestError(
        parsed.data.statusCode,
        parsed.data.code,
        parsed.data.message,
        parsed.data.details,
      );
    }
  } catch {
    // Fallback below if response body is not JSON
  }
  return new ApiRequestError(
    response.status,
    `HTTP_${response.status}`,
    `Request failed with status ${response.status}`,
  );
}

export async function fetchConcertTicketsClient(
  concertId: string,
): Promise<ConcertTicketsResponse> {
  const response = await fetch(
    `${PUBLIC_API_URL}/api/concerts/${encodeURIComponent(concertId)}/tickets`,
    {
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data: unknown = await response.json();
  return ConcertTicketsResponseSchema.parse(data);
}

export async function createBookingClient(
  payload: CreateBookingRequest,
  idempotencyKey: string,
): Promise<CreateBookingResponse> {
  const response = await fetch(`${PUBLIC_API_URL}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data: unknown = await response.json();
  return CreateBookingResponseSchema.parse(data);
}
