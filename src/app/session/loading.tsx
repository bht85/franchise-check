export default function SessionLoadingSkeleton() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white flex flex-col">
      <div className="skeleton-delayed flex-1 flex flex-col">
        <header className="h-16 border-b border-white/10 px-4 sm:px-6 flex items-center justify-between max-w-3xl mx-auto w-full">
          <div className="h-5 w-20 rounded bg-white/10 animate-pulse" />
          <div className="h-5 w-32 rounded bg-white/10 animate-pulse" />
          <div className="h-6 w-20 rounded-full bg-white/10 animate-pulse" />
        </header>
        <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-7 space-y-5">
          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="h-4 w-24 rounded bg-[#F59E0B]/25 animate-pulse" />
            <div className="h-7 w-48 rounded bg-white/10 animate-pulse" />
            <div className="h-2 w-full rounded-full bg-white/8 animate-pulse" />
          </div>
          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-white/6 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 rounded-2xl bg-[#13151C] border border-white/8 animate-pulse" />
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
