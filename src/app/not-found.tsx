import Link from 'next/link'
import { ArrowRight, Calculator, Home, Scale, Search } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'

const QUICK_BRANDS = ['메가엠지씨커피', '컴포즈커피', 'GS25', '교촌치킨'] as const

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] flex flex-col">
      <DashboardHeader />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-14">
        <div className="w-full max-w-xl bg-[#13151C] border border-white/10 rounded-3xl p-6 sm:p-10 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs font-extrabold text-[#F59E0B] tabular-nums">
            404 · 페이지를 찾을 수 없습니다
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight break-keep">
              요청하신 주소를 찾을 수 없습니다
            </h1>
            <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
              주소가 변경되었거나 삭제된 페이지입니다. 아래 메뉴에서 공정위 정보공개서 조회나 무료 계산기를 바로 이용해 보세요.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
            <Link
              href="/"
              className="min-h-[44px] bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-extrabold rounded-xl px-4 py-3 text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Home size={16} />
              홈으로 가기
            </Link>
            <Link
              href="/compare"
              className="min-h-[44px] bg-[#161820] hover:bg-white/10 border border-white/12 text-white font-bold rounded-xl px-4 py-3 text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Scale size={15} className="text-[#F59E0B]" />
              브랜드 비교표
            </Link>
            <Link
              href="/tools"
              className="min-h-[44px] bg-[#161820] hover:bg-white/10 border border-white/12 text-white font-bold rounded-xl px-4 py-3 text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Calculator size={15} className="text-[#F59E0B]" />
              실수익 계산기
            </Link>
          </div>

          <div className="pt-5 border-t border-white/10 text-left space-y-2.5">
            <p className="text-xs font-bold text-[#9CA3AF] flex items-center gap-1.5">
              <Search size={13} className="text-[#F59E0B]" />
              인기 프랜차이즈 정보공개서 바로 보기 (로그인 불필요)
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_BRANDS.map((name) => (
                <Link
                  key={name}
                  href={`/brand/${encodeURIComponent(name)}`}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C10] border border-white/12 hover:border-[#F59E0B]/50 text-xs sm:text-sm font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1 transition-colors"
                >
                  {name}
                  <ArrowRight size={12} className="text-[#F59E0B]" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
