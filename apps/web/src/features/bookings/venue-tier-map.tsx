import { formatUsdFromCents, TicketTier } from '@repo/contracts';
import { TIER_THEMES } from '@/features/concerts/tier-theme';

export function VenueTierMap({ tiers }: { tiers: TicketTier[] }) {
  const vip = tiers.find((t) => t.tierCode === 'VIP');
  const frontRow = tiers.find((t) => t.tierCode === 'FRONT_ROW');
  const ga = tiers.find((t) => t.tierCode === 'GA');

  const orderedZones = [frontRow, vip, ga].filter((t): t is TicketTier => Boolean(t));

  return (
    <div className="rounded-2xl border border-[#e7e2d8] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ece7dc] pb-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#141413]">
          Stage &amp; Venue Zones
        </span>
        <span className="text-[11px] font-medium text-stone-500">General zone admission</span>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex w-full items-center justify-center rounded-b-2xl rounded-t-md bg-[#141413] py-2.5 text-center shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#faf8f5]">
            MAIN STAGE
          </span>
        </div>

        {orderedZones.map((zone) => {
          const theme = TIER_THEMES[zone.tierCode];

          return (
            <div
              key={zone.id}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                zone.isSoldOut ? 'border-stone-200 bg-stone-100 text-stone-400' : theme.zoneBg
              }`}
            >
              <span className="truncate font-semibold">{zone.name}</span>

              <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                <span className={zone.isSoldOut ? 'font-semibold text-rose-600' : ''}>
                  {zone.isSoldOut ? 'Sold Out' : `${zone.availableQuantity} left`}
                </span>
                <span className="font-bold text-[#141413]">
                  {formatUsdFromCents(zone.priceCents)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
