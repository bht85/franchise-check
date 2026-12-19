'use client'

import { useState } from 'react'
import {
  TrendingDown,
  TrendingUp,
  MapPin,
  Ruler,
  Calendar,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Repeat,
  Hammer,
  Landmark,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Scale,
} from 'lucide-react'
import { formatKRW } from '@/types'
import type {
  FtcHqFinancial,
  FtcInteriorCost,
  FtcLawViolation,
  FtcRegionStoreItem,
  FtcYearPoint,
} from '@/lib/ftc-api'

interface DeepInsightProps {
  brandName: string
  businessStartDate?: string
  hqRepName?: string
  majorProducts?: string
  storeCount: number
  directStoreCount?: number | null
  newCount?: number
  closureCount: number
  transferCount?: number
  turnoverCount?: number
  turnoverRatePct?: number
  monthlyAvgSalesWon: number
  areaMonthlySalesWon?: number
  estimatedAvgPyeong?: number | null
  history?: FtcYearPoint[]
  regionalStores?: FtcRegionStoreItem[]
  interiorCost?: FtcInteriorCost | null
  hqFinancial?: FtcHqFinancial | null
  lawViolation?: FtcLawViolation | null
  loadingRegional?: boolean
}

const PYEONG_PRESETS = [10, 15, 20, 30, 40] as const

function formatBusinessDate(raw?: string): { text: string; years: number | null } | null {
  if (!raw) return null
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length < 6) return null
  const year = Number(digits.slice(0, 4))
  const month = Number(digits.slice(4, 6))
  if (!Number.isFinite(year) || year < 1950) return null
  const currentYear = new Date().getFullYear()
  const years = Math.max(1, currentYear - year + 1)
  return {
    text: `${year}.${String(month).padStart(2, '0')} 개시`,
    years,
  }
}

export default function FtcDeepInsights({
  businessStartDate,
  hqRepName,
  majorProducts,
  storeCount,
  directStoreCount,
  newCount = 0,
  closureCount,
  transferCount = 0,
  turnoverCount,
  turnoverRatePct,
  monthlyAvgSalesWon,
  areaMonthlySalesWon = 0,
  estimatedAvgPyeong,
  history = [],
  regionalStores = [],
  interiorCost = null,
  hqFinancial = null,
  lawViolation = null,
  loadingRegional = false,
}: DeepInsightProps) {
  const defaultPyeong =
    estimatedAvgPyeong && estimatedAvgPyeong > 0
      ? PYEONG_PRESETS.reduce((prev, curr) =>
          Math.abs(curr - estimatedAvgPyeong) < Math.abs(prev - estimatedAvgPyeong) ? curr : prev
        )
      : 15
  const [customPyeong, setCustomPyeong] = useState<number | null>(null)
  const [showAllRegions, setShowAllRegions] = useState(false)
  const [mobileOpen, setMobileOpen] = useState<{
    regions?: boolean
    interior?: boolean
    finance?: boolean
    law?: boolean
  }>({})
  const selectedPyeong = customPyeong ?? defaultPyeong
  const toggleMobileSection = (key: 'regions' | 'interior' | 'finance' | 'law') =>
    setMobileOpen((prev) => ({ ...prev, [key]: !prev[key] }))

  const startInfo = formatBusinessDate(businessStartDate)
  const resolvedTurnoverCount = turnoverCount ?? closureCount + transferCount
  const denom = storeCount + closureCount
  const resolvedTurnoverPct =
    turnoverRatePct ?? (denom > 0 ? Math.round((resolvedTurnoverCount / denom) * 1000) / 10 : 0)

  // 3개년 추세 경고 계산
  const sortedHistory = [...history].sort((a, b) => Number(a.year) - Number(b.year))
  const validSalesHistory = sortedHistory.filter((h) => h.monthlyAvgSalesWon > 0)
  const salesDeltaPct =
    validSalesHistory.length >= 2
      ? Math.round(
          ((validSalesHistory[validSalesHistory.length - 1].monthlyAvgSalesWon -
            validSalesHistory[0].monthlyAvgSalesWon) /
            validSalesHistory[0].monthlyAvgSalesWon) *
            100
        )
      : null

  const isClosureExceedingNew = closureCount > newCount && closureCount >= 3

  // 수도권(서울·경기·인천) 집중도 계산
  const nonZeroRegions = regionalStores.filter((r) => r.totalCount > 0)
  const totalRegionalCount = regionalStores.reduce((s, r) => s + r.totalCount, 0)
  const metroCount = regionalStores
    .filter((r) => r.area === '서울' || r.area === '경기' || r.area === '인천')
    .reduce((s, r) => s + r.totalCount, 0)
  const metroSharePct =
    totalRegionalCount > 0 ? Math.round((metroCount / totalRegionalCount) * 100) : null
  const topRegions = showAllRegions ? regionalStores : nonZeroRegions.slice(0, 6)
  const maxRegionTotal = Math.max(1, ...regionalStores.map((r) => r.totalCount))

  const estimatedPyeongSalesWon =
    areaMonthlySalesWon > 0 ? selectedPyeong * areaMonthlySalesWon : 0

  return (
    <div className="space-y-3 pt-2">
      {/* 1. 본사 업력 · 대표자 · 실질 점포 손바뀜(명의변경 포함) 요약 바 */}
      <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/12 print:border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-[13px]">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[#CBD5E1] print:text-slate-700">
          {startInfo && (
            <span className="inline-flex items-center gap-1">
              <Calendar size={13} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
              가맹사업 {startInfo.text}
              {startInfo.years && (
                <strong className="text-white print:text-slate-900">
                  ({startInfo.years}년차)
                </strong>
              )}
            </span>
          )}
          {hqRepName && (
            <span>
              대표: <strong className="text-white print:text-slate-900">{hqRepName}</strong>
            </span>
          )}
          {majorProducts && (
            <span className="text-[#CBD5E1] print:text-slate-500">
              취급품목: {majorProducts}
            </span>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs tabular-nums shrink-0">
          <Repeat size={13} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
          <span className="text-[#CBD5E1] print:text-slate-600">
            폐점+손바뀜(명의변경):{' '}
            <strong
              className={
                resolvedTurnoverPct >= 15
                  ? 'text-rose-400 print:text-rose-700'
                  : 'text-[#F8FAFC] print:text-slate-900'
              }
            >
              연 {resolvedTurnoverCount.toLocaleString()}건 ({resolvedTurnoverPct}%)
            </strong>
          </span>
        </div>
      </div>

      {/* 2. 최근 3개년 추세 (2023 → 2024 → 2025) */}
      {sortedHistory.length >= 2 && (
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/12 print:border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-bold text-[#F8FAFC] print:text-slate-900 flex items-center gap-1.5">
                {salesDeltaPct !== null && salesDeltaPct < -10 ? (
                  <TrendingDown size={15} className="text-rose-400 shrink-0" />
                ) : (
                  <TrendingUp size={15} className="text-[#F59E0B] shrink-0" />
                )}
                공시 {validSalesHistory.length > 0 ? `${validSalesHistory.length}개년` : `${sortedHistory.length}개년`} 매출 추세 ({validSalesHistory.length >= 2 ? `${validSalesHistory[0].year}→${validSalesHistory[validSalesHistory.length - 1].year}` : `${sortedHistory[0].year}~${sortedHistory[sortedHistory.length - 1].year}`})
              </p>
              <p className="text-xs text-[#9CA3AF] print:text-slate-500 mt-1 break-keep leading-relaxed">
                영업사원이 &ldquo;요즘 계속 성장 중&rdquo;이라 말할 때, 실제 연도별 매출과 개·폐점 변화를 확인하세요.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {salesDeltaPct !== null && salesDeltaPct <= -10 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-300 print:text-rose-700 bg-rose-500/15 print:bg-rose-50 border border-rose-500/30 px-2.5 py-0.5 rounded-full">
                  <AlertTriangle size={11} />
                  공식 월매출 {salesDeltaPct}% 하락세
                </span>
              )}
              {salesDeltaPct !== null && salesDeltaPct >= 10 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 print:text-emerald-700 bg-emerald-500/15 print:bg-emerald-50 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                  공식 월매출 +{salesDeltaPct}% 상승
                </span>
              )}
              {isClosureExceedingNew && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 print:text-amber-800 bg-amber-500/15 print:bg-amber-50 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                  <AlertTriangle size={11} />
                  신규({newCount})보다 폐점({closureCount}) 다수
                </span>
              )}
            </div>
          </div>

          <div
            className={`grid gap-2.5 ${
              sortedHistory.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {sortedHistory.map((pt, idx) => {
              const isLatest = idx === sortedHistory.length - 1
              return (
                <div
                  key={pt.year}
                  className={`rounded-xl p-3 border tabular-nums ${
                    isLatest
                      ? 'bg-[#161820] print:bg-white border-[#F59E0B]/40'
                      : 'bg-[#12141B] print:bg-white border-white/8 print:border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`text-xs font-extrabold ${
                        isLatest ? 'text-[#F59E0B] print:text-amber-700' : 'text-[#9CA3AF] print:text-slate-600'
                      }`}
                    >
                      {pt.year}년 공시
                    </span>
                    <span className="text-[11px] text-[#CBD5E1] print:text-slate-700 font-semibold">
                      가맹 {pt.storeCount.toLocaleString()}개
                    </span>
                  </div>
                  <p className="text-base font-extrabold text-white print:text-slate-900">
                    월 {pt.monthlyAvgSalesWon > 0 ? formatKRW(pt.monthlyAvgSalesWon) : '미공시'}
                  </p>
                  <p className="text-xs text-[#CBD5E1] print:text-slate-600 mt-1">
                    신규 +{pt.newCount} · 폐점 {pt.closureCount} · 양도양수 {pt.transferCount}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. 평당(3.3㎡) 매출 내 평수 환산 + 시·도별 가맹/직영 분포 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* 좌측: 평당 매출 & 내 희망 평수 환산 */}
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/10 print:border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div>
            <p className="text-xs font-bold text-[#F8FAFC] print:text-slate-900 flex items-center gap-1.5 mb-1">
              <Ruler size={14} className="text-[#F59E0B] print:text-amber-600" />
              3.3㎡(1평)당 공식 매출 · 내 매장 평수 환산
            </p>
            {areaMonthlySalesWon > 0 ? (
              <>
                <p className="text-xs text-[#9CA3AF] print:text-slate-600 leading-relaxed break-keep">
                  공시 월평균 매출({formatKRW(monthlyAvgSalesWon)})은{' '}
                  {estimatedAvgPyeong ? (
                    <strong className="text-[#F8FAFC] print:text-slate-900">
                      약 {estimatedAvgPyeong}평 평균 매장 기준
                    </strong>
                  ) : (
                    '전체 평균 기준'
                  )}
                  이며, <strong className="text-[#F59E0B] print:text-amber-700">평당 월평균 {formatKRW(areaMonthlySalesWon)}</strong>입니다.
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 print:hidden">
                  <span className="text-[11px] text-[#717784] mr-1">내 예정 평수:</span>
                  {PYEONG_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCustomPyeong(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedPyeong === p
                          ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                          : 'bg-[#161820] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/40'
                      }`}
                    >
                      {p}평
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-[#717784] print:text-slate-500 mt-1 break-keep">
                매장 수가 5개 미만이거나 공정위에 평당 매출 수치가 별도 공시되지 않은 브랜드입니다. 본사에 실제 10~15평 소형 매장 매출 자료를 별도 요청하세요.
              </p>
            )}
          </div>

          {areaMonthlySalesWon > 0 && (
            <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-[#9CA3AF] print:text-slate-600">
                  {selectedPyeong}평 오픈 시 공정위 평균 환산
                </span>
                <span className="text-base font-extrabold text-[#F59E0B] print:text-amber-700 tabular-nums">
                  월 {formatKRW(estimatedPyeongSalesWon)}
                </span>
              </div>
              {estimatedAvgPyeong && selectedPyeong < estimatedAvgPyeong && (
                <p className="text-[11px] text-[#9CA3AF] print:text-slate-500 mt-1 break-keep">
                  공식 평균({estimatedAvgPyeong}평 기준)보다 작은 매장이므로 본사 구두 평균 매출과 차이가 날 수 있습니다.
                </p>
              )}
            </div>
          )}
        </div>

        {/* 우측: 시·도별 가맹점 & 직영점 분포 (모바일 아코디언 · 데스크톱/인쇄 상시 펼침) */}
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/12 print:border-slate-200 rounded-xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => toggleMobileSection('regions')}
            className="w-full flex flex-wrap items-center justify-between gap-2 text-left md:pointer-events-none cursor-pointer md:cursor-default"
          >
            <p className="text-[13px] font-bold text-[#F8FAFC] print:text-slate-900 flex items-center gap-1.5">
              <MapPin size={14} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
              지역별 매장 · 직영점 분포
            </p>
            <div className="flex items-center gap-2">
              {typeof directStoreCount === 'number' && (
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    directStoreCount === 0
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 print:text-amber-800 print:bg-amber-50'
                      : 'bg-white/8 text-[#CBD5E1] border-white/10 print:text-slate-700 print:bg-white'
                  }`}
                >
                  직영점 {directStoreCount.toLocaleString()}개
                </span>
              )}
              <span className="md:hidden print:hidden text-[#9CA3AF]">
                {mobileOpen.regions ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </div>
          </button>

          <div className={mobileOpen.regions ? 'space-y-3' : 'hidden md:block print:block space-y-3'}>
            {loadingRegional ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#9CA3AF]">
                <Loader2 size={14} className="animate-spin text-[#F59E0B]" />
                시·도별 매장 분포 불러오는 중...
              </div>
            ) : regionalStores.length > 0 ? (
              <>
                <div className="space-y-2">
                  {topRegions.map((r) => {
                    const pct = Math.max(4, Math.round((r.totalCount / maxRegionTotal) * 100))
                    return (
                      <div key={r.area} className="flex items-center gap-2.5 text-xs tabular-nums">
                        <span className="w-10 text-[#CBD5E1] print:text-slate-700 font-semibold shrink-0">
                          {r.area}
                        </span>
                        <div className="flex-1 h-2 bg-white/8 print:bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#F59E0B] rounded-full"
                            style={{ width: r.totalCount > 0 ? `${pct}%` : '0%' }}
                          />
                        </div>
                        <span className="w-36 text-right text-xs text-[#CBD5E1] print:text-slate-600 shrink-0">
                          총 {r.totalCount.toLocaleString()}개 (가맹 {r.franchiseCount.toLocaleString()}
                          {r.directCount > 0 ? ` · 직영 ${r.directCount.toLocaleString()}` : ''})
                        </span>
                      </div>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {metroSharePct !== null && metroSharePct >= 75 && totalRegionalCount >= 10 ? (
                    <p className="text-xs text-[#CBD5E1] print:text-slate-600 break-keep">
                      수도권 비중 <strong className="text-[#F59E0B]">{metroSharePct}%</strong> — 비수도권 창업 시 물류·관리 망을 꼭 확인하세요.
                    </p>
                  ) : (
                    <span className="text-xs text-[#9CA3AF] print:text-slate-500">
                      전국 {nonZeroRegions.length}개 시·도 출점 중
                    </span>
                  )}

                  {regionalStores.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllRegions((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer print:hidden"
                    >
                      {showAllRegions ? (
                        <>
                          접기 <ChevronUp size={13} />
                        </>
                      ) : (
                        <>
                          전체 {regionalStores.length}개 지역 <ChevronDown size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-[#9CA3AF] print:text-slate-500 py-2 break-keep">
                지역별 상세 분포 데이터가 등록되지 않은 브랜드입니다.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4. 공정위 공식 평당 인테리어 비용 (모바일 아코디언 · 데스크톱/인쇄 상시 펼침) */}
      {interiorCost && (
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-[#F59E0B]/30 print:border-slate-200 rounded-xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => toggleMobileSection('interior')}
            className="w-full flex flex-wrap items-center justify-between gap-2 text-left md:pointer-events-none cursor-pointer md:cursor-default"
          >
            <p className="text-[13px] font-bold text-[#F8FAFC] print:text-slate-900 flex items-center gap-1.5 flex-wrap">
              <Hammer size={14} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
              공정위 공식 신고 인테리어 비용
              {interiorCost.standardAreaPyeong > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white/8 print:bg-white text-[#CBD5E1] print:text-slate-700">
                  기준 {interiorCost.standardAreaPyeong}평
                </span>
              )}
            </p>
            <div className="flex items-center gap-2 md:hidden print:hidden">
              <span className="text-xs font-extrabold text-[#F59E0B] tabular-nums">
                평당 {interiorCost.unitAreaCostRangeText}
              </span>
              <span className="text-[#9CA3AF]">
                {mobileOpen.interior ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </div>
          </button>

          <div
            className={
              mobileOpen.interior
                ? 'flex flex-col sm:flex-row sm:items-center justify-between gap-3'
                : 'hidden md:flex print:flex flex-col sm:flex-row sm:items-center justify-between gap-3'
            }
          >
            <p className="text-xs text-[#CBD5E1] print:text-slate-600 break-keep leading-relaxed">
              본사 견적서의 평당 인테리어 단가가 아래 공식 범위를 크게 초과하거나 별도공사(철거·전기증설·냉난방·간판)가 빠져 있는지 대조해 보세요.
            </p>
            <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0 tabular-nums">
              <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl px-3.5 py-2.5 sm:text-right">
                <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500">
                  3.3㎡(1평)당 단가
                </span>
                <span className="text-sm font-extrabold text-[#F59E0B] print:text-amber-700">
                  {interiorCost.unitAreaCostRangeText}
                </span>
              </div>
              <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl px-3.5 py-2.5 sm:text-right">
                <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500">
                  기준 면적 총액
                </span>
                <span className="text-sm font-extrabold text-white print:text-slate-900">
                  {interiorCost.totalCostRangeText}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. 가맹본부 재무 건전성 (모바일 아코디언 · 데스크톱/인쇄 상시 펼침) */}
      {hqFinancial && (
        <div className="bg-[#0B0C10] print:bg-slate-50 border border-white/12 print:border-slate-200 rounded-xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => toggleMobileSection('finance')}
            className="w-full flex flex-wrap items-center justify-between gap-2 text-left md:pointer-events-none cursor-pointer md:cursor-default"
          >
            <p className="text-[13px] font-bold text-[#F8FAFC] print:text-slate-900 flex items-center gap-1.5">
              <Landmark size={14} className="text-[#F59E0B] print:text-amber-600 shrink-0" />
              가맹본부 재무 건전성 ({hqFinancial.accountingYear}년 결산)
            </p>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${
                  hqFinancial.healthGrade === 'danger'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 print:bg-rose-50 print:text-rose-700'
                    : hqFinancial.healthGrade === 'caution'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 print:bg-amber-50 print:text-amber-800'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 print:bg-emerald-50 print:text-emerald-700'
                }`}
              >
                {hqFinancial.healthGrade === 'danger' ? (
                  <ShieldAlert size={12} />
                ) : hqFinancial.healthGrade === 'caution' ? (
                  <AlertTriangle size={12} />
                ) : (
                  <CheckCircle2 size={12} />
                )}
                {hqFinancial.healthLabel}
              </span>
              <span className="md:hidden print:hidden text-[#9CA3AF]">
                {mobileOpen.finance ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </div>
          </button>

          <div
            className={`${
              mobileOpen.finance ? 'grid' : 'hidden md:grid print:grid'
            } grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums`}
          >
            <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl p-3">
              <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500 mb-0.5">본사 매출액</span>
              <span className="text-sm font-extrabold text-white print:text-slate-900">
                {hqFinancial.salesText}
              </span>
            </div>
            <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl p-3">
              <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500 mb-0.5">
                본사 영업이익
                {hqFinancial.operatingMarginPct !== null
                  ? ` (${hqFinancial.operatingMarginPct}%)`
                  : ''}
              </span>
              <span
                className={`text-sm font-extrabold ${
                  hqFinancial.isOperatingLoss
                    ? 'text-rose-400 print:text-rose-700'
                    : 'text-[#F59E0B] print:text-amber-700'
                }`}
              >
                {hqFinancial.operatingProfitText}
              </span>
            </div>
            <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl p-3">
              <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500 mb-0.5">본사 자본 · 자산</span>
              <span className="text-sm font-bold text-white print:text-slate-900">
                {hqFinancial.capitalText}
              </span>
              <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500 mt-0.5">
                자산 {hqFinancial.assetsText}
              </span>
            </div>
            <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-xl p-3">
              <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500 mb-0.5">추정 부채비율</span>
              <span
                className={`text-sm font-extrabold ${
                  hqFinancial.isCapitalImpaired ||
                  (hqFinancial.debtRatioPct !== null && hqFinancial.debtRatioPct >= 200)
                    ? 'text-rose-400 print:text-rose-700'
                    : 'text-emerald-400 print:text-emerald-700'
                }`}
              >
                {hqFinancial.isCapitalImpaired
                  ? '자본잠식'
                  : hqFinancial.debtRatioPct !== null
                  ? `${hqFinancial.debtRatioPct}%`
                  : '-'}
              </span>
              <span className="block text-[11px] text-[#9CA3AF] print:text-slate-500 mt-0.5">
                부채 {hqFinancial.debtText}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-[#717784] print:text-slate-500 leading-relaxed break-keep">
            ※ 공정위 정보공개서 재무 항목은 <strong>공시 구간값(범위) 평균 추정치</strong>로 제공됩니다. 판정 기준: 영업흑자이며 부채비율 200% 미만 ‘재무 안정’ / 부채비율 200~299% 또는 영업적자 ‘주의’ / 자본잠식·부채 300% 이상·연속 적자 ‘위험’.
          </p>
        </div>
      )}

      {/* 6. 가맹본부 법 위반 · 시정조치 · 소송 제재 이력 (모바일 아코디언 · 데스크톱/인쇄 상시 펼침) */}
      {lawViolation && (
        <div
          className={`rounded-xl p-4 border space-y-3 ${
            lawViolation.hasViolation
              ? 'bg-rose-500/8 print:bg-rose-50 border-rose-500/30 print:border-rose-200'
              : 'bg-[#0B0C10] print:bg-slate-50 border-white/12 print:border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => toggleMobileSection('law')}
            className="w-full flex flex-wrap items-center justify-between gap-2 text-left md:pointer-events-none cursor-pointer md:cursor-default"
          >
            <p className="text-[13px] font-bold text-[#F8FAFC] print:text-slate-900 flex items-center gap-1.5">
              {lawViolation.hasViolation ? (
                <Scale size={14} className="text-rose-400 print:text-rose-600 shrink-0" />
              ) : (
                <ShieldCheck size={14} className="text-emerald-400 print:text-emerald-600 shrink-0" />
              )}
              법 위반 · 분쟁 제재 이력 ({lawViolation.year}년 공시)
            </p>
            <div className="flex items-center gap-2 md:hidden print:hidden">
              <span
                className={`text-xs font-extrabold ${
                  lawViolation.hasViolation ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {lawViolation.hasViolation ? `총 ${lawViolation.totalCount}건` : '이력 0건'}
              </span>
              <span className="text-[#9CA3AF]">
                {mobileOpen.law ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </div>
          </button>

          <div
            className={
              mobileOpen.law
                ? 'flex flex-col sm:flex-row sm:items-center justify-between gap-3'
                : 'hidden md:flex print:flex flex-col sm:flex-row sm:items-center justify-between gap-3'
            }
          >
            <p className="text-xs text-[#CBD5E1] print:text-slate-600 break-keep leading-relaxed">
              {lawViolation.hasViolation
                ? '공정거래위원회 최근 3개년 공시 기준 제재·패소 이력이 확인됩니다. 계약 전 가맹사업법 위반 내용과 특약을 점검하세요.'
                : '공정거래위원회 공시 기준 시정조치·민사패소·형벌 선고 이력이 없습니다.'}
            </p>

            <div className="flex flex-wrap items-center gap-2 shrink-0 tabular-nums text-xs font-bold">
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  lawViolation.ftcCorrectionCount > 0
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 print:bg-white print:text-rose-700'
                    : 'bg-[#161820] text-[#CBD5E1] border-white/10 print:bg-white print:text-slate-600'
                }`}
              >
                시정조치 {lawViolation.ftcCorrectionCount}건
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  lawViolation.civilLossCount > 0
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 print:bg-white print:text-rose-700'
                    : 'bg-[#161820] text-[#CBD5E1] border-white/10 print:bg-white print:text-slate-600'
                }`}
              >
                민사패소 {lawViolation.civilLossCount}건
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  lawViolation.criminalPenaltyCount > 0
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 print:bg-white print:text-rose-700'
                    : 'bg-[#161820] text-[#CBD5E1] border-white/10 print:bg-white print:text-slate-600'
                }`}
              >
                형벌선고 {lawViolation.criminalPenaltyCount}건
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
