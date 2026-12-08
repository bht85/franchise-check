import { Building2, TrendingUp, AlertTriangle, Store } from 'lucide-react'
import { formatKRW, type ReportData } from '@/types'
import FtcDeepInsights from '@/components/ftc/FtcDeepInsights'

type FtcSummaryData = NonNullable<ReportData['ftc_summary']>

export default function FtcBenchmarkSection({ ftc }: { ftc: FtcSummaryData }) {
  const bench = ftc.industryBenchmark
  const categoryName = bench?.categoryName || ftc.categoryMedium || ftc.categoryLarge || '동종 업종'

  const salesDiffPct =
    bench && bench.avgMonthlySalesWon > 0 && ftc.monthlyAvgSalesWon > 0
      ? Math.round(((ftc.monthlyAvgSalesWon - bench.avgMonthlySalesWon) / bench.avgMonthlySalesWon) * 100)
      : null

  const startupDiffPct =
    bench && bench.avgStartupCostWon > 0 && ftc.totalStartupCostWon > 0
      ? Math.round(((ftc.totalStartupCostWon - bench.avgStartupCostWon) / bench.avgStartupCostWon) * 100)
      : null

  return (
    <section className="bg-[#13151C] print:bg-white rounded-2xl p-5 sm:p-6 border border-[#F59E0B]/30 print:border-slate-300">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Building2 size={17} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
          <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">
            공정위 공식 데이터 · {categoryName} 평균 비교
          </h2>
        </div>
        <span className="text-[11px] font-semibold text-[#9CA3AF] print:text-slate-500 tabular-nums">
          {ftc.year}년 정보공개서 기준{bench ? ` (${bench.brandCount.toLocaleString()}개 브랜드 평균)` : ''}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/8 print:border-slate-200 rounded-xl p-3">
          <div className="flex items-center gap-1 text-[11px] text-[#8E95A2] print:text-slate-500 mb-1">
            <Store size={12} className="text-[#F59E0B] print:text-amber-600" />
            전국 가맹점
          </div>
          <p className="text-base sm:text-lg font-extrabold text-[#F8FAFC] print:text-slate-900 tabular-nums">
            {ftc.storeCount.toLocaleString()}개
          </p>
          <p className="text-[11px] text-[#717784] print:text-slate-500 tabular-nums mt-0.5">
            {typeof ftc.directStoreCount === 'number'
              ? `직영 ${ftc.directStoreCount}개${typeof ftc.newCount === 'number' ? ` · 신규 +${ftc.newCount}` : ''}`
              : typeof ftc.newCount === 'number'
              ? `신규 +${ftc.newCount.toLocaleString()}개`
              : '가맹점 기준'}
          </p>
        </div>

        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/8 print:border-slate-200 rounded-xl p-3">
          <div className="flex items-center gap-1 text-[11px] text-[#8E95A2] print:text-slate-500 mb-1">
            <AlertTriangle size={12} className="text-[#F59E0B] print:text-amber-600" />
            해지·종료율
          </div>
          <p
            className={`text-base sm:text-lg font-extrabold tabular-nums ${
              ftc.closureRatePct >= 12
                ? 'text-rose-400 print:text-rose-600'
                : ftc.closureRatePct >= 6
                ? 'text-[#F59E0B] print:text-amber-600'
                : 'text-emerald-400 print:text-emerald-700'
            }`}
          >
            {ftc.closureRatePct}%
          </p>
          <p className="text-[11px] text-[#717784] print:text-slate-500 tabular-nums mt-0.5">
            {bench ? `업종 평균 ${bench.avgClosureRatePct}%` : `해지·종료 ${ftc.closureCount}개`}
          </p>
        </div>

        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/8 print:border-slate-200 rounded-xl p-3">
          <div className="flex items-center gap-1 text-[11px] text-[#8E95A2] print:text-slate-500 mb-1">
            <TrendingUp size={12} className="text-[#F59E0B] print:text-amber-600" />
            공식 월평균 매출
          </div>
          <p className="text-base sm:text-lg font-extrabold text-[#F59E0B] print:text-amber-700 tabular-nums">
            {ftc.monthlyAvgSalesWon > 0 ? formatKRW(ftc.monthlyAvgSalesWon) : '미공시'}
          </p>
          <p className="text-[11px] text-[#717784] print:text-slate-500 tabular-nums mt-0.5">
            {bench && bench.avgMonthlySalesWon > 0
              ? `평균 ${formatKRW(bench.avgMonthlySalesWon)}${
                  salesDiffPct !== null ? ` (${salesDiffPct >= 0 ? `+${salesDiffPct}` : salesDiffPct}%)` : ''
                }`
              : '연매출 12개월 환산'}
          </p>
        </div>

        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/8 print:border-slate-200 rounded-xl p-3">
          <div className="text-[11px] text-[#8E95A2] print:text-slate-500 mb-1">공식 초기 창업비</div>
          <p className="text-base sm:text-lg font-extrabold text-[#F8FAFC] print:text-slate-900 tabular-nums">
            {ftc.totalStartupCostWon > 0 ? formatKRW(ftc.totalStartupCostWon) : '미공시'}
          </p>
          <p className="text-[11px] text-[#717784] print:text-slate-500 tabular-nums mt-0.5">
            {bench && bench.avgStartupCostWon > 0
              ? `평균 ${formatKRW(bench.avgStartupCostWon)}${
                  startupDiffPct !== null
                    ? ` (${startupDiffPct >= 0 ? `+${startupDiffPct}` : startupDiffPct}%)`
                    : ''
                }`
              : '점포 임차·별도공사 제외'}
          </p>
        </div>
      </div>

      <div className="mb-4">
        <FtcDeepInsights
          brandName={ftc.brandName}
          businessStartDate={ftc.businessStartDate}
          hqRepName={ftc.hqRepName}
          majorProducts={ftc.majorProducts}
          storeCount={ftc.storeCount}
          directStoreCount={ftc.directStoreCount}
          newCount={ftc.newCount}
          closureCount={ftc.closureCount}
          transferCount={ftc.transferCount}
          turnoverCount={ftc.turnoverCount}
          turnoverRatePct={ftc.turnoverRatePct}
          monthlyAvgSalesWon={ftc.monthlyAvgSalesWon}
          areaMonthlySalesWon={ftc.areaMonthlySalesWon}
          estimatedAvgPyeong={ftc.estimatedAvgPyeong}
          history={ftc.history}
          regionalStores={ftc.regionalStores}
          interiorCost={ftc.interiorCost}
          hqFinancial={ftc.hqFinancial}
          lawViolation={ftc.lawViolation}
        />
      </div>

      <p className="text-xs text-[#9CA3AF] print:text-slate-600 leading-relaxed break-keep">
        공정거래위원회 등록 정보공개서 기준 평균 수치입니다. 실제 수익성은 입지·평수·임차료·배달 수수료 및 필수 물류 차액가맹금에 따라 달라지므로 본사 상담 조건과 반드시 대조하세요.
      </p>
    </section>
  )
}
