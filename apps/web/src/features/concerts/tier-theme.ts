import { TierCode } from '@repo/contracts';

export interface TierTheme {
  badgeVariant: 'vip' | 'frontRow' | 'ga';
  label: string;
  barColor: string;
  selectedBorder: string;
  zoneBg: string;
}

export const TIER_THEMES: Record<TierCode, TierTheme> = {
  VIP: {
    badgeVariant: 'vip',
    label: 'VIP',
    barColor: 'bg-[#c58c1f]',
    selectedBorder: 'border-[#c58c1f] ring-2 ring-[#c58c1f]/20',
    zoneBg: 'bg-[#fdf6e7] border-[#ead7a8] text-[#7c530e]',
  },
  FRONT_ROW: {
    badgeVariant: 'frontRow',
    label: 'Front Row',
    barColor: 'bg-[#e84825]',
    selectedBorder: 'border-[#e84825] ring-2 ring-[#e84825]/20',
    zoneBg: 'bg-[#fff1eb] border-[#f6c8b6] text-[#9b2f13]',
  },
  GA: {
    badgeVariant: 'ga',
    label: 'GA',
    barColor: 'bg-[#2a6b5f]',
    selectedBorder: 'border-[#2a6b5f] ring-2 ring-[#2a6b5f]/20',
    zoneBg: 'bg-[#edf6f3] border-[#bfe0d6] text-[#1e4e45]',
  },
};

export function getAvailabilityPercent(available: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((available / total) * 100)));
}
