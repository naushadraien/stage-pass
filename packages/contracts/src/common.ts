import { z } from 'zod';

export const MAX_TICKETS_PER_TIER = 10;

export const TierCodeSchema = z.enum(['VIP', 'FRONT_ROW', 'GA']);
export type TierCode = z.infer<typeof TierCodeSchema>;

export const MockPaymentModeSchema = z.enum(['success', 'decline']);
export type MockPaymentMode = z.infer<typeof MockPaymentModeSchema>;

export const ApiErrorResponseSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
  timestamp: z.string().datetime(),
  path: z.string().optional(),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export interface MockUserProfile {
  id: string;
  name: string;
  email: string;
  country: string;
}

export const MOCK_USERS: readonly MockUserProfile[] = [
  {
    id: 'user-us-alex',
    name: 'Alex Rivera',
    email: 'alex.rivera@example.com',
    country: 'United States',
  },
  {
    id: 'user-uk-priya',
    name: 'Priya Patel',
    email: 'priya.patel@example.co.uk',
    country: 'United Kingdom',
  },
  {
    id: 'user-jp-kenji',
    name: 'Kenji Sato',
    email: 'kenji.sato@example.jp',
    country: 'Japan',
  },
  {
    id: 'user-de-lena',
    name: 'Lena Weber',
    email: 'lena.weber@example.de',
    country: 'Germany',
  },
  {
    id: 'user-br-lucas',
    name: 'Lucas Silva',
    email: 'lucas.silva@example.com.br',
    country: 'Brazil',
  },
] as const;

export function formatUsdFromCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
