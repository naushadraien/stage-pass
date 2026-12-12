import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[#e7e2d8] bg-[#f3efe7]/70">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-stone-600 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="font-serif text-sm font-bold text-[#141413] hover:text-[#e84825]"
          >
            StagePass
          </Link>
          <span aria-hidden="true">·</span>
          <span>Official face-value concert passes with instant confirmation.</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-medium">
          <span>Currency: USD ($)</span>
          <span aria-hidden="true">·</span>
          <span>Showtimes in UTC</span>
        </div>
      </div>
    </footer>
  );
}
