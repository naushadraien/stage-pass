import { AlertTriangle, Sparkles } from 'lucide-react';
import { formatUsdFromCents } from '@repo/contracts';
import { fetchConcertsServer } from '@/lib/server-api';
import { ConcertCard } from '@/features/concerts/concert-card';
import { Card } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let concerts = null;
  let loadError: string | null = null;

  try {
    concerts = await fetchConcertsServer();
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Unable to load concert catalog.';
  }

  const totalAvailableTickets =
    concerts?.reduce(
      (sum, c) => sum + c.tiers.reduce((tSum, t) => tSum + t.availableQuantity, 0),
      0,
    ) ?? 0;

  return (
    <main className="space-y-12">
      {/* Warm Light Editorial Hero */}
      <section className="paper-grid relative overflow-hidden rounded-3xl border border-[#e7e2d8] bg-[#f3efe7] p-7 sm:p-11">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e2dcd0] bg-white px-3.5 py-1 text-xs font-semibold text-[#b93815] shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
              <span>2026 / 2027 World Concert Series</span>
            </div>

            <h1 className="font-serif text-4xl font-bold tracking-tight text-[#141413] sm:text-5xl lg:text-6xl">
              Unforgettable nights,{' '}
              <span className="italic text-[#e84825]">reserved in seconds.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-stone-600">
              Browse live concert availability across VIP ({formatUsdFromCents(10000)}), Front Row (
              {formatUsdFromCents(5000)}), and General Admission ({formatUsdFromCents(1000)}) in USD
              with instant pass confirmation.
            </p>
          </div>

          {concerts && concerts.length > 0 && (
            <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:shrink-0">
              <div className="rounded-2xl border border-[#e2dcd0] bg-white px-4 py-3.5 text-center shadow-xs">
                <p className="font-mono text-2xl font-extrabold text-[#141413] tabular-nums">
                  {concerts.length}
                </p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                  Live Shows
                </p>
              </div>
              <div className="rounded-2xl border border-[#e2dcd0] bg-white px-4 py-3.5 text-center shadow-xs">
                <p className="font-mono text-2xl font-extrabold text-[#e84825] tabular-nums">
                  {totalAvailableTickets}
                </p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                  Passes Left
                </p>
              </div>
              <div className="rounded-2xl border border-[#e2dcd0] bg-white px-4 py-3.5 text-center shadow-xs">
                <p className="font-mono text-2xl font-extrabold text-[#141413] tabular-nums">
                  {formatUsdFromCents(1000)}
                </p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                  From (GA)
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Catalog Grid */}
      {loadError ? (
        <Card className="border-rose-200 bg-rose-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-rose-900">
                Ticket Catalog Temporarily Unavailable
              </h2>
              <p className="mt-1 text-sm text-rose-700">{loadError}</p>
              <p className="mt-2 text-xs text-stone-600">
                Ensure the NestJS API and PostgreSQL database are running and refresh the page.
              </p>
            </div>
          </div>
        </Card>
      ) : concerts && concerts.length === 0 ? (
        <Card className="p-10 text-center">
          <h2 className="text-lg font-semibold text-[#141413]">No Concerts Available</h2>
          <p className="mt-1 text-sm text-stone-500">
            Run the database seed script to populate sample concerts and ticket tiers.
          </p>
        </Card>
      ) : (
        <section aria-label="Upcoming concerts" className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-[#e7e2d8] pb-3">
            <h2 className="font-serif text-2xl font-bold text-[#141413]">Featured Concerts</h2>
            <span className="text-xs font-medium text-stone-500">
              All prices in USD · Showtimes in UTC
            </span>
          </div>
          <div className="grid gap-8 md:grid-cols-2">
            {concerts?.map((concert) => (
              <ConcertCard key={concert.id} concert={concert} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
