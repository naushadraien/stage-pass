'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6">
      <h2 className="text-lg font-semibold text-rose-200">Something went wrong</h2>
      <p className="mt-1 text-sm text-rose-200/80">{error.message}</p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500"
      >
        Try again
      </button>
    </div>
  );
}
