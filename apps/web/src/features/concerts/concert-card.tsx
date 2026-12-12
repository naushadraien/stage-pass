import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { ConcertSummary, formatUsdFromCents } from '@repo/contracts';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ConcertPosterArt } from './concert-poster-art';
import { TIER_THEMES } from './tier-theme';

function formatEventDate(isoString: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(new Date(isoString));
}

export function ConcertCard({ concert }: { concert: ConcertSummary }) {
  const totalRemaining = concert.tiers.reduce((sum, tier) => sum + tier.availableQuantity, 0);
  const totalCapacity = concert.tiers.reduce((sum, tier) => sum + tier.totalQuantity, 0);
  const allSoldOut = totalRemaining === 0;
  const minPriceCents = concert.tiers.reduce(
    (min, tier) => (tier.priceCents < min ? tier.priceCents : min),
    concert.tiers[0]?.priceCents ?? 0,
  );

  return (
    <Card className="group flex flex-col justify-between overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-14px_rgba(20,20,19,0.16)]">
      <div>
        <div className="relative">
          <ConcertPosterArt slug={concert.slug} artist={concert.artist} title={concert.title} />
          <div className="absolute left-4 top-4">
            {allSoldOut ? (
              <Badge variant="danger">Sold Out</Badge>
            ) : totalRemaining <= Math.max(10, Math.round(totalCapacity * 0.1)) ? (
              <Badge variant="vermilion">Selling Fast · {totalRemaining} left</Badge>
            ) : (
              <Badge variant="outline" className="bg-white/95 shadow-sm backdrop-blur-sm">
                {totalRemaining} passes available
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-4 p-6">
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#e84825]">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatEventDate(concert.startsAt)} UTC</span>
            </p>
            <h2 className="font-serif text-2xl font-bold tracking-tight text-[#141413]">
              {concert.title}
            </h2>
            <p className="flex items-center gap-1.5 text-sm text-stone-600">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
              <span>
                {concert.venue} · {concert.city}, {concert.country}
              </span>
            </p>
          </div>

          <p className="text-sm leading-relaxed text-stone-600">{concert.description}</p>

          {/* Warm Paper Tier Price Breakdown */}
          <div className="divide-y divide-[#ece7dc] rounded-xl border border-[#ece7dc] bg-[#faf8f5] px-4">
            {concert.tiers.map((tier) => {
              const theme = TIER_THEMES[tier.tierCode];
              return (
                <div key={tier.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Badge variant={theme.badgeVariant}>{theme.label}</Badge>
                    {tier.isSoldOut ? (
                      <span className="text-xs font-semibold text-rose-600">Sold Out</span>
                    ) : (
                      <span className="text-xs text-stone-500 tabular-nums">
                        {tier.availableQuantity} left
                      </span>
                    )}
                  </div>

                  <span className="font-mono font-bold text-[#141413] tabular-nums">
                    {formatUsdFromCents(tier.priceCents)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-[#ece7dc] bg-[#f7f4ee] px-6 py-4">
        <div>
          <span className="block text-[11px] font-medium uppercase tracking-wider text-stone-500">
            Tickets from
          </span>
          <span className="font-mono text-xl font-extrabold text-[#141413] tabular-nums">
            {formatUsdFromCents(minPriceCents)}{' '}
            <span className="font-sans text-xs font-medium text-stone-500">USD</span>
          </span>
        </div>

        <Link
          href={`/concerts/${concert.id}`}
          className="inline-flex items-center gap-2 rounded-full bg-[#e84825] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d03919] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f4ee]"
        >
          <span>{allSoldOut ? 'View Event' : 'Select Tickets'}</span>
          <ArrowRight
            className="h-4 w-4 transition group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </Card>
  );
}
