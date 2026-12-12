import Link from 'next/link';
import { Globe, Ticket } from 'lucide-react';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e7e2d8] bg-[#faf8f5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-md text-lg font-bold tracking-tight text-[#141413] transition hover:text-[#e84825] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141413] text-[#faf8f5] transition group-hover:bg-[#e84825]">
              <Ticket className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-serif text-xl tracking-tight">StagePass</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 sm:flex">
            <Link
              href="/"
              className="text-sm font-medium text-stone-600 transition hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e84825]"
            >
              Concerts
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="hidden items-center gap-1.5 rounded-full border border-[#e2dcd0] bg-white px-3 py-1.5 font-medium text-stone-700 sm:inline-flex">
            <Globe className="h-3.5 w-3.5 text-[#e84825]" aria-hidden="true" />
            <span>Global · USD ($)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>Official Box Office</span>
          </span>
        </div>
      </div>
    </header>
  );
}
