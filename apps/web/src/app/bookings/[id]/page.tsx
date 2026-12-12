import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, CheckCircle2, MapPin, Ticket, User } from 'lucide-react';
import { formatUsdFromCents } from '@repo/contracts';
import { fetchBookingByIdServer } from '@/lib/server-api';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { TIER_THEMES } from '@/features/concerts/tier-theme';

export const dynamic = 'force-dynamic';

function formatUtcDate(isoString: string): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(isoString));
}

function PassBarcode({ reference }: { reference: string }) {
  const bars = Array.from({ length: 34 }, (_, idx) => {
    const code = reference.charCodeAt(idx % reference.length);
    const width = ((code + idx) % 3) + 1;
    return { x: idx * 7, width };
  });

  return (
    <svg
      viewBox="0 0 240 42"
      className="h-10 w-48 text-[#141413]"
      aria-label={`Pass barcode for ${reference}`}
      role="img"
    >
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={2} width={bar.width * 1.4} height={38} fill="currentColor" />
      ))}
    </svg>
  );
}

export default async function BookingConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchBookingByIdServer(id);

  if (!data) {
    notFound();
  }

  const { booking, concert } = data;
  const totalTickets = booking.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#e2dcd0] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All concerts</span>
        </Link>
      </div>

      {/* Tactile Paper Concert Ticket Stub */}
      <Card className="overflow-hidden border-[#dfd9cc]">
        <div className="bg-[#f3efe7] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-xs">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                  Booking Confirmed · Official Pass
                </p>
                <h1 className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-[#141413] sm:text-3xl">
                  {booking.bookingReference}
                </h1>
                <p className="mt-1 text-xs text-stone-500">
                  Confirmed at {formatUtcDate(booking.createdAt)} UTC
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <Badge variant="vermilion">{booking.status}</Badge>
              <span className="font-mono text-xs font-semibold text-stone-600">
                {totalTickets} {totalTickets === 1 ? 'Pass' : 'Passes'}
              </span>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#e2dcd0] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#e84825]">
              {concert.artist}
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-bold text-[#141413]">{concert.title}</h2>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-medium text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
                {formatUtcDate(concert.startsAt)} UTC
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
                {concert.venue} · {concert.city}, {concert.country}
              </span>
            </div>
          </div>
        </div>

        {/* Perforation Divider */}
        <div className="ticket-perforation flex h-6 items-center bg-white px-6" aria-hidden="true">
          <div className="w-full border-t-2 border-dashed border-[#e2dcd0]" />
        </div>

        <div className="space-y-6 bg-white p-6 pt-2 sm:p-8 sm:pt-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#ece7dc] bg-[#faf8f5] p-4 text-sm">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <User className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
                <span>Pass Holder</span>
              </p>
              <p className="mt-1.5 font-bold text-[#141413]">{booking.mockUserName}</p>
              <p className="text-xs text-stone-500">{booking.mockUserEmail}</p>
            </div>
            <div className="rounded-xl border border-[#ece7dc] bg-[#faf8f5] p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Payment Status
              </p>
              <p className="mt-1.5 font-bold text-emerald-700">{booking.paymentStatus}</p>
              <p className="text-xs text-stone-500">Simulated USD transaction</p>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#ece7dc] pt-5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
              <Ticket className="h-4 w-4 text-[#e84825]" aria-hidden="true" />
              <span>Allocated Ticket Tiers</span>
            </h3>

            <ul className="divide-y divide-[#ece7dc] rounded-xl border border-[#ece7dc] bg-[#faf8f5] px-4">
              {booking.items.map((item) => {
                const theme = TIER_THEMES[item.tierCode];
                return (
                  <li key={item.id} className="flex items-center justify-between py-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Badge variant={theme.badgeVariant}>{theme.label}</Badge>
                      <span className="font-mono text-xs text-stone-600 tabular-nums">
                        {item.quantity} × {formatUsdFromCents(item.unitPriceCents)}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#141413] tabular-nums">
                      {formatUsdFromCents(item.subtotalCents)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-baseline justify-between border-t border-[#ece7dc] pt-4">
              <span className="text-sm font-semibold text-stone-600">Total Paid (USD)</span>
              <span className="font-mono text-3xl font-extrabold text-[#141413] tabular-nums">
                {formatUsdFromCents(booking.totalCents)}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-[#ece7dc] pt-5 sm:flex-row sm:items-center">
            <PassBarcode reference={booking.bookingReference} />

            <div className="flex flex-wrap gap-3">
              <Link
                href={`/concerts/${concert.id}`}
                className="inline-flex items-center justify-center rounded-full bg-[#e84825] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#d03919] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825]"
              >
                Book More Tickets
              </Link>
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-full border border-[#dfd9cc] bg-[#faf8f5] px-5 py-2.5 text-xs font-semibold text-[#141413] transition hover:border-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825]"
              >
                Browse All Concerts
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </main>
  );
}
