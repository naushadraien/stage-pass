'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  CreateBookingRequest,
  CreateBookingRequestSchema,
  formatUsdFromCents,
  MAX_TICKETS_PER_TIER,
  MOCK_USERS,
  MockPaymentMode,
  TicketTier,
} from '@repo/contracts';
import { ApiRequestError, createBookingClient, fetchConcertTicketsClient } from '@/lib/browser-api';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getAvailabilityPercent, TIER_THEMES } from '@/features/concerts/tier-theme';

interface TicketCheckoutPanelProps {
  concertId: string;
  concertTitle: string;
  initialTiers: TicketTier[];
}

function buildPayloadFingerprint(payload: CreateBookingRequest): string {
  const sortedItems = [...payload.items].sort((a, b) =>
    a.ticketTierId.localeCompare(b.ticketTierId),
  );
  return JSON.stringify({
    concertId: payload.concertId,
    mockUserId: payload.mockUserId,
    paymentMode: payload.paymentMode,
    items: sortedItems,
  });
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function TicketCheckoutPanel({
  concertId,
  concertTitle,
  initialTiers,
}: TicketCheckoutPanelProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const ticketsQuery = useQuery({
    queryKey: ['concert-tickets', concertId],
    queryFn: () => fetchConcertTicketsClient(concertId),
    initialData: {
      concertId,
      currency: 'USD' as const,
      tiers: initialTiers,
    },
  });

  const tiers = ticketsQuery.data.tiers;

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedUserId, setSelectedUserId] = useState<string>(MOCK_USERS[0].id);
  const [paymentMode, setPaymentMode] = useState<MockPaymentMode>('success');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<{
    code: string;
    message: string;
    canRetrySameKey: boolean;
  } | null>(null);

  // Maintain one Idempotency-Key per logical checkout attempt.
  // Reused on retry of the identical payload; regenerated if payload changes.
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const selectedUser = useMemo(
    () => MOCK_USERS.find((u) => u.id === selectedUserId) ?? MOCK_USERS[0],
    [selectedUserId],
  );

  const selectedItems = useMemo(
    () =>
      tiers
        .map((tier) => ({
          tier,
          quantity: quantities[tier.id] ?? 0,
        }))
        .filter((entry) => entry.quantity > 0),
    [tiers, quantities],
  );

  const advisoryTotalCents = useMemo(
    () => selectedItems.reduce((sum, entry) => sum + entry.tier.priceCents * entry.quantity, 0),
    [selectedItems],
  );

  const totalSelectedTickets = useMemo(
    () => selectedItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [selectedItems],
  );

  const updateQuantity = (tier: TicketTier, nextQty: number) => {
    const maxAllowed = Math.min(tier.availableQuantity, MAX_TICKETS_PER_TIER);
    const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(nextQty)));
    setQuantities((prev) => ({ ...prev, [tier.id]: clamped }));
    setValidationError(null);
    setStatusError(null);
  };

  const bookingMutation = useMutation({
    mutationFn: async ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateBookingRequest;
      idempotencyKey: string;
    }) => createBookingClient(payload, idempotencyKey),
    onSuccess: async (result) => {
      idempotencyRef.current = null;
      await queryClient.invalidateQueries({ queryKey: ['concert-tickets', concertId] });
      router.refresh();
      router.push(`/bookings/${result.booking.id}`);
    },
    onError: async (error: unknown) => {
      if (error instanceof ApiRequestError) {
        if (error.code === 'INSUFFICIENT_INVENTORY') {
          await queryClient.invalidateQueries({ queryKey: ['concert-tickets', concertId] });
          router.refresh();
          idempotencyRef.current = null;
          setStatusError({
            code: error.code,
            message: `${error.message} Live availability has been refreshed.`,
            canRetrySameKey: false,
          });
          return;
        }

        if (error.code === 'PAYMENT_DECLINED') {
          setStatusError({
            code: error.code,
            message: `${error.message} No tickets were consumed. You may switch payment mode or retry.`,
            canRetrySameKey: true,
          });
          return;
        }

        if (error.code === 'IDEMPOTENCY_KEY_CONFLICT') {
          idempotencyRef.current = null;
        }

        setStatusError({
          code: error.code,
          message: error.message,
          canRetrySameKey: error.statusCode >= 500,
        });
        return;
      }

      setStatusError({
        code: 'NETWORK_ERROR',
        message:
          'Unable to reach the booking server. You can safely retry — your idempotency key prevents duplicate bookings.',
        canRetrySameKey: true,
      });
    },
  });

  const handleCheckoutSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);
    setStatusError(null);

    const candidatePayload = {
      concertId,
      mockUserId: selectedUser.id,
      mockUserName: selectedUser.name,
      mockUserEmail: selectedUser.email,
      paymentMode,
      items: selectedItems.map((entry) => ({
        ticketTierId: entry.tier.id,
        quantity: entry.quantity,
      })),
    };

    const parsed = CreateBookingRequestSchema.safeParse(candidatePayload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setValidationError(firstIssue?.message ?? 'Please select at least one ticket.');
      return;
    }

    const fingerprint = buildPayloadFingerprint(parsed.data);
    if (!idempotencyRef.current || idempotencyRef.current.fingerprint !== fingerprint) {
      idempotencyRef.current = {
        fingerprint,
        key: crypto.randomUUID(),
      };
    }

    bookingMutation.mutate({
      payload: parsed.data,
      idempotencyKey: idempotencyRef.current.key,
    });
  };

  return (
    <form
      onSubmit={handleCheckoutSubmit}
      className="grid items-start gap-8 lg:grid-cols-12"
      noValidate
    >
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e2d8] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#141413]">Choose Your Passes</h2>
            <p className="text-xs text-stone-500">
              Up to {MAX_TICKETS_PER_TIER} passes per tier · All prices in USD
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void ticketsQuery.refetch();
            }}
            disabled={ticketsQuery.isFetching}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd9cc] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${ticketsQuery.isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Availability</span>
          </button>
        </div>

        <div className="space-y-4">
          {tiers.map((tier) => {
            const qty = quantities[tier.id] ?? 0;
            const maxAllowed = Math.min(tier.availableQuantity, MAX_TICKETS_PER_TIER);
            const isSoldOut = tier.isSoldOut || tier.availableQuantity === 0;
            const theme = TIER_THEMES[tier.tierCode];
            const pct = getAvailabilityPercent(tier.availableQuantity, tier.totalQuantity);
            const isLowStock = !isSoldOut && pct <= 20;

            return (
              <Card
                key={tier.id}
                className={`p-5 transition ${
                  qty > 0 ? theme.selectedBorder : 'hover:border-stone-300'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={theme.badgeVariant}>{theme.label}</Badge>
                      <h3 className="text-lg font-bold text-[#141413]">{tier.name}</h3>
                      {isSoldOut ? (
                        <Badge variant="danger">Sold Out</Badge>
                      ) : isLowStock ? (
                        <Badge variant="vermilion">{tier.availableQuantity} left · Low Stock</Badge>
                      ) : (
                        <span className="text-xs font-medium text-stone-500 tabular-nums">
                          {tier.availableQuantity} of {tier.totalQuantity} remaining
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-stone-600">{tier.description}</p>
                  </div>

                  <div className="shrink-0 sm:text-right">
                    <p className="font-mono text-2xl font-extrabold text-[#141413] tabular-nums">
                      {formatUsdFromCents(tier.priceCents)}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
                      per ticket
                    </p>
                  </div>
                </div>

                {/* Warm capacity meter */}
                <div
                  className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#efeae0]"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isSoldOut ? 'bg-rose-300' : theme.barColor
                    }`}
                    style={{ width: `${isSoldOut ? 100 : pct}%` }}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0ece3] pt-3.5">
                  <div className="flex items-center gap-1.5">
                    <span className="mr-1 text-xs font-medium text-stone-500">Quick add:</span>
                    {[1, 2, 4].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isSoldOut || preset > maxAllowed || bookingMutation.isPending}
                        onClick={() => updateQuantity(tier, preset)}
                        className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] disabled:cursor-not-allowed disabled:opacity-35 ${
                          qty === preset
                            ? 'border-[#e84825] bg-[#fff1eb] text-[#b93815]'
                            : 'border-[#e2dcd0] bg-[#faf8f5] text-stone-700 hover:border-stone-400'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    {qty > 0 && (
                      <button
                        type="button"
                        disabled={bookingMutation.isPending}
                        onClick={() => updateQuantity(tier, 0)}
                        className="ml-1 text-xs font-medium text-stone-500 underline-offset-2 hover:text-[#141413] hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Decrease ${tier.name} quantity`}
                      disabled={isSoldOut || qty <= 0 || bookingMutation.isPending}
                      onClick={() => updateQuantity(tier, qty - 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#dfd9cc] bg-white text-[#141413] transition hover:border-stone-400 hover:bg-[#faf8f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <label htmlFor={`qty-${tier.id}`} className="sr-only">
                      {tier.name} quantity
                    </label>
                    <input
                      id={`qty-${tier.id}`}
                      type="number"
                      min={0}
                      max={maxAllowed}
                      disabled={isSoldOut || bookingMutation.isPending}
                      value={qty}
                      onChange={(e) => {
                        const parsedNum = Number.parseInt(e.target.value || '0', 10);
                        updateQuantity(tier, Number.isNaN(parsedNum) ? 0 : parsedNum);
                      }}
                      className="h-9 w-14 rounded-xl border border-[#dfd9cc] bg-[#faf8f5] text-center font-mono text-sm font-bold text-[#141413] tabular-nums focus:border-[#e84825] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e84825]/25 disabled:cursor-not-allowed disabled:opacity-35"
                    />

                    <button
                      type="button"
                      aria-label={`Increase ${tier.name} quantity`}
                      disabled={isSoldOut || qty >= maxAllowed || bookingMutation.isPending}
                      onClick={() => updateQuantity(tier, qty + 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#dfd9cc] bg-white text-[#141413] transition hover:border-stone-400 hover:bg-[#faf8f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Sticky Box Office Checkout Sheet */}
      <div className="lg:sticky lg:top-24 lg:col-span-5">
        <Card className="overflow-hidden">
          <div className="border-b border-[#ece7dc] bg-[#f3efe7] px-6 py-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#141413]">Order Summary</h2>
              <Badge variant="outline">USD · No Hidden Fees</Badge>
            </div>
            <p className="mt-0.5 truncate text-xs font-medium text-stone-600">{concertTitle}</p>
          </div>

          <div className="space-y-5 p-6">
            <div>
              <label
                htmlFor="mock-user-select"
                className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
                <span>Attendee Profile (Mocked)</span>
              </label>

              <select
                id="mock-user-select"
                value={selectedUserId}
                disabled={bookingMutation.isPending}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setStatusError(null);
                }}
                className="mt-2 w-full rounded-xl border border-[#dfd9cc] bg-[#faf8f5] px-3.5 py-2.5 text-sm font-medium text-[#141413] focus:border-[#e84825] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e84825]/25"
              >
                {MOCK_USERS.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.country})
                  </option>
                ))}
              </select>

              <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-[#ece7dc] bg-[#faf8f5] px-3.5 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141413] text-xs font-bold text-[#faf8f5]">
                  {getInitials(selectedUser.name)}
                </span>
                <div className="min-w-0 text-xs">
                  <p className="truncate font-semibold text-[#141413]">{selectedUser.name}</p>
                  <p className="truncate text-stone-500">
                    {selectedUser.email} · {selectedUser.country}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600">
                <CreditCard className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
                <span>Simulated Payment</span>
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={bookingMutation.isPending}
                  onClick={() => {
                    setPaymentMode('success');
                    setStatusError(null);
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] ${
                    paymentMode === 'success'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500/20'
                      : 'border-[#e2dcd0] bg-[#faf8f5] text-stone-600 hover:border-stone-400'
                  }`}
                >
                  Approve Payment
                </button>
                <button
                  type="button"
                  disabled={bookingMutation.isPending}
                  onClick={() => {
                    setPaymentMode('decline');
                    setStatusError(null);
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] ${
                    paymentMode === 'decline'
                      ? 'border-rose-500 bg-rose-50 text-rose-900 ring-1 ring-rose-500/20'
                      : 'border-[#e2dcd0] bg-[#faf8f5] text-stone-600 hover:border-stone-400'
                  }`}
                >
                  Simulate Decline
                </button>
              </div>
            </div>

            <div className="border-t border-[#ece7dc] pt-4">
              {selectedItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#dcd5c7] bg-[#faf8f5] px-4 py-5 text-center text-xs text-stone-500">
                  Select one or more ticket tiers on the left to review your order.
                </div>
              ) : (
                <ul className="space-y-2 text-sm">
                  {selectedItems.map(({ tier, quantity }) => (
                    <li
                      key={tier.id}
                      className="flex items-center justify-between rounded-xl bg-[#faf8f5] px-3.5 py-2 text-stone-700"
                    >
                      <span>
                        <span className="font-mono font-bold text-[#141413]">{quantity}×</span>{' '}
                        {tier.name}
                      </span>
                      <span className="font-mono font-semibold text-[#141413] tabular-nums">
                        {formatUsdFromCents(tier.priceCents * quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 flex items-baseline justify-between border-t border-[#ece7dc] pt-4">
                <div>
                  <span className="text-sm font-semibold text-[#141413]">
                    Total ({totalSelectedTickets} {totalSelectedTickets === 1 ? 'pass' : 'passes'})
                  </span>
                  <p className="text-[11px] text-stone-500">Confirmed in USD at checkout</p>
                </div>
                <span className="font-mono text-3xl font-extrabold text-[#141413] tabular-nums">
                  {formatUsdFromCents(advisoryTotalCents)}
                </span>
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <span>{validationError}</span>
              </div>
            )}

            {statusError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-mono font-bold">{statusError.code}</p>
                  <p className="leading-relaxed">{statusError.message}</p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={bookingMutation.isPending || totalSelectedTickets === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#e84825] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#d03919] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {bookingMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Confirming Passes...</span>
                </>
              ) : statusError?.canRetrySameKey ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Retry Checkout (Idempotent)</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Complete Booking</span>
                </>
              )}
            </button>
          </div>
        </Card>
      </div>
    </form>
  );
}
