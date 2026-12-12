export function ConcertPosterArt({
  slug,
  artist,
  title,
}: {
  slug: string;
  artist: string;
  title: string;
}) {
  const imageSrc = slug.includes('aurora')
    ? '/images/aurora-tour.jpg'
    : '/images/midnight-symphony.jpg';

  return (
    <div className="relative h-56 w-full overflow-hidden bg-[#1c1917]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageSrc}
        alt={`${title} by ${artist} live stage`}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141413]/85 via-[#141413]/20 to-transparent"
      />
      <div className="pointer-events-none absolute inset-x-5 bottom-4 flex items-end justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#faf8f5]">
          {artist}
        </span>
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white backdrop-blur-sm">
          Live Tour
        </span>
      </div>
    </div>
  );
}
