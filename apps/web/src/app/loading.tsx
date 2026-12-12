export default function Loading() {
  return (
    <div className="space-y-12" aria-busy="true" aria-label="Loading concerts">
      <div className="h-56 animate-pulse rounded-3xl border border-[#e7e2d8] bg-[#f3efe7]" />
      <div className="grid gap-8 md:grid-cols-2">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="h-[460px] animate-pulse rounded-2xl border border-[#e7e2d8] bg-white"
          />
        ))}
      </div>
    </div>
  );
}
