import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react';
import { fetchConcertByIdServer } from '@/lib/server-api';
import { Badge } from '@/components/ui/badge';
import { TicketCheckoutPanel } from '@/features/bookings/ticket-checkout-panel';
import { VenueTierMap } from '@/features/bookings/venue-tier-map';

export const dynamic = 'force-dynamic';

function formatUtcDate(isoString: string): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(isoString));
}

export default async function ConcertDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const concert = await fetchConcertByIdServer(id);

  if (!concert) {
    notFound();
  }

  const totalRemaining = concert.tiers.reduce((sum, t) => sum + t.availableQuantity, 0);
  const imageSrc = concert.slug.includes('aurora')
    ? '/images/aurora-tour.jpg'
    : '/images/midnight-symphony.jpg';

  return (
    <main className="space-y-10">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#e2dcd0] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All concerts</span>
        </Link>
      </div>

      {/* Editorial Split Hero with Concert Poster & Venue Map */}
      <section className="overflow-hidden rounded-3xl border border-[#e7e2d8] bg-[#f3efe7] shadow-sm">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-7">
            <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-[#e2dcd0] bg-[#1c1917] sm:h-60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc}
                alt={`${concert.title} by ${concert.artist}`}
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141413]/75 via-transparent to-transparent"
              />
              <div className="absolute bottom-4 left-4 flex items-center gap-2.5">
                <Badge variant="vermilion">{concert.artist}</Badge>
                {totalRemaining === 0 ? (
                  <Badge variant="danger">Sold Out</Badge>
                ) : (
                  <Badge variant="outline" className="bg-white/95">
                    {totalRemaining} passes left
                  </Badge>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-serif text-3xl font-bold tracking-tight text-[#141413] sm:text-4xl">
                {concert.title}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
                {concert.description}
              </p>

              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-stone-700">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#e84825]" aria-hidden="true" />
                  {formatUtcDate(concert.startsAt)} UTC
                </span>
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#e84825]" aria-hidden="true" />
                  {concert.venue} · {concert.city}, {concert.country}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <VenueTierMap tiers={concert.tiers} />
          </div>
        </div>
      </section>

      <TicketCheckoutPanel
        concertId={concert.id}
        concertTitle={concert.title}
        initialTiers={concert.tiers}
      />
    </main>
  );
}
