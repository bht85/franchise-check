export default function DashboardLoadingSkeleton() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white">
      <div className="skeleton-delayed">
        <header className="h-14 sm:h-16 border-b border-white/10 px-4 sm:px-6 flex items-center justify-between max-w-6xl mx-auto">
          <div className="h-8 w-28 rounded-lg bg-white/10 animate-pulse" />
          <div className="h-9 w-36 rounded-xl bg-white/10 animate-pulse" />
        </header>
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5">
          <div className="space-y-2">
            <div className="h-4 w-24 rounded bg-[#F59E0B]/25 animate-pulse" />
            <div className="h-8 w-44 rounded bg-white/10 animate-pulse" />
            <div className="h-6 w-72 rounded-full bg-white/8 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-44 rounded-2xl bg-[#13151C] border border-white/10 animate-pulse" />
              <div className="h-44 rounded-2xl bg-[#13151C] border border-white/10 animate-pulse" />
            </div>
            <div className="space-y-4">
              <div className="h-40 rounded-2xl bg-[#13151C] border border-white/10 animate-pulse" />
              <div className="h-56 rounded-2xl bg-[#13151C] border border-white/10 animate-pulse" />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
