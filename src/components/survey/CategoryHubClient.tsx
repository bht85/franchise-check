'use client'

import { useState, useMemo, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowRight,
  Wallet,
  Handshake,
  Coins,
  TrendingUp,
  FileSignature,
  SearchCheck,
  CheckCircle2,
  BarChart3,
  X,
  Loader2,
  Building2,
  Sparkles,
  FileSearch,
  AlertCircle,
  Clock,
} from 'lucide-react'
import {
  formatKRW,
  type Brand,
  type DocumentExtraction,
  type Question,
  type QuestionAnswer,
} from '@/types'
import {
  computeUnifiedSessionSummary,
  VERIFICATION_CATEGORIES,
} from '@/lib/session-readiness'
import QuickResultTeaser from '@/components/survey/QuickResultTeaser'
import SessionProgressHeader from '@/components/session/SessionProgressHeader'
import { trackFunnelEvent } from '@/lib/analytics'
import { getPublishedPromoEndDate } from '@/lib/operator-info'
import type { FtcBrandSummary } from '@/lib/ftc-api'

const CATEGORY_ICON_MAP = {
  1: Wallet,
  3: Handshake,
  4: Coins,
  5: TrendingUp,
  6: FileSignature,
  7: SearchCheck,
} as const

function getScoreBadge(score: number) {
  if (score >= 75) {
    return { label: '양호', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' }
  }
  if (score >= 50) {
    return { label: '추가 확인 필요', cls: 'bg-amber-500/15 text-[#FBBF24] border-amber-500/30' }
  }
  if (score >= 30) {
    return { label: '주의', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30' }
  }
  return { label: '확인 필요', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' }
}

function formatCompletedDate(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'numeric', day: 'numeric' })
}

interface Props {
  sessionId: string
  brand?: Brand
  brandName: string
  hqName: string
  ftcSummary?: FtcBrandSummary | null
  initialQuestions: Question[]
  allQuestions?: Question[]
  initialAnswers: QuestionAnswer[]
  extractions?: DocumentExtraction[]
  justCompletedStep: number | null
  prevPct?: number | null
  prevScore?: number | null
  hasExistingReport?: boolean
  newsSlot?: ReactNode
  showTeaser?: boolean
}

export default function CategoryHubClient({
  sessionId,
  brand,
  brandName,
  hqName,
  ftcSummary,
  initialQuestions,
  allQuestions,
  initialAnswers,
  extractions = [],
  justCompletedStep,
  prevPct = null,
  prevScore = null,
  hasExistingReport = false,
  newsSlot,
  showTeaser,
}: Props) {
  const router = useRouter()
  const [isReportLoading, setIsReportLoading] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)
  const [showBanner, setShowBanner] = useState(true)

  const summary = useMemo(
    () =>
      computeUnifiedSessionSummary({
        sessionId,
        brand:
          brand ??
          ({
            id: sessionId,
            user_id: '',
            brand_name: brandName,
            hq_name: hqName,
            created_at: '',
          } as Brand),
        questions: allQuestions && allQuestions.length > 0 ? allQuestions : initialQuestions,
        answers: initialAnswers,
        extractions,
        ftcSummary,
      }),
    [sessionId, brand, brandName, hqName, allQuestions, initialQuestions, initialAnswers, extractions, ftcSummary]
  )

  const {
    readinessScore,
    overallProgressPct,
    answeredCount,
    confirmedCount,
    totalQuestions,
    conditionalCount,
    completedCategoriesCount,
    totalCategoriesCount,
    categories,
    recommendedNextCategory,
    missingItemsSorted,
  } = summary
  const remainingUnverifiedCount = missingItemsSorted.length
  const promoEndDate = getPublishedPromoEndDate()

  const startedCount = categories.filter((c) => c.completionPct > 0).length
  const justCompletedCategory = justCompletedStep
    ? VERIFICATION_CATEGORIES.find((c) => c.step === justCompletedStep)
    : null
  const justCompletedSummary = justCompletedStep
    ? categories.find((c) => c.step === justCompletedStep)
    : null

  const totalFtcAutoCount = categories.reduce((sum, c) => sum + c.ftcAutoCount, 0)

  const handleReportClick = async () => {
    if (isReportLoading) return
    setIsReportLoading(true)
    setReportError(null)
    try {
      trackFunnelEvent('verification_complete', {
        session_id: sessionId,
        brand_name: brandName,
        channel: 'category_hub',
      })
      const res = await fetch('/api/risk/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId }),
      })
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(errJson.error || `리포트 생성에 실패했습니다. (HTTP ${res.status})`)
      }
      trackFunnelEvent('report_generated', {
        session_id: sessionId,
        brand_name: brandName,
      })
      router.push(`/session/${sessionId}/report`)
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : '리포트 생성 중 오류가 발생했습니다. 다시 시도해 주세요.'
      )
      setIsReportLoading(false)
    }
  }

  const scoreDelta = prevScore !== null ? readinessScore - prevScore : null
  const [showToast, setShowToast] = useState(Boolean(justCompletedCategory))

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white flex flex-col">
      <SessionProgressHeader
        backHref="/dashboard"
        backLabel="대시보드"
        title={brandName}
        subtitle={hqName}
        overallPct={overallProgressPct}
        answeredCount={answeredCount}
        totalQuestions={totalQuestions}
        completedCategories={completedCategoriesCount}
        totalCategories={totalCategoriesCount}
        readinessScore={readinessScore}
      />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-7 space-y-5">
        {/* 영역 완료 변화 피드백 배너 (진행률 전후 + 준비도 점수 변동 이유) */}
        {justCompletedCategory && showBanner && (
          <div className="bg-emerald-500/12 border border-emerald-500/35 rounded-2xl px-4 py-3.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-bold text-emerald-200 break-keep">
                  {justCompletedCategory.label}{' '}
                  {justCompletedSummary?.completionPct === 100 ? '완료' : '점검 반영'}
                  {prevPct !== null && prevPct !== overallProgressPct
                    ? ` · 전체 진행률 ${prevPct}% → ${overallProgressPct}%`
                    : ` · 전체 진행률 ${overallProgressPct}%`}
                  {prevScore !== null && scoreDelta !== null
                    ? ` · 준비도 ${prevScore}점 → ${readinessScore}점 (${
                        scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta
                      }점)`
                    : ` · 현재 준비도 ${readinessScore}점`}
                </p>
                <p className="text-xs text-emerald-100/85 break-keep">
                  {justCompletedSummary
                    ? `${justCompletedCategory.label} ${justCompletedSummary.confirmedCount}개 확인 반영`
                    : `${justCompletedCategory.label} 항목 반영 완료`}
                  {recommendedNextCategory
                    ? ` · 다음 추천 영역은 「${recommendedNextCategory.label}」입니다.`
                    : ' · 6개 전체 영역 점검을 완료했습니다!'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowBanner(false)}
              className="text-emerald-300 hover:text-white p-1.5 rounded-lg cursor-pointer shrink-0"
              aria-label="닫기"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* 브랜드 정보 & 단일 통합 준비도 + 추천 다음 행동 */}
        <div className="bg-[#13151C] rounded-2xl border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <span className="text-xs font-bold text-[#F59E0B] block mb-1">검증 중인 브랜드</span>
              <h1 className="text-2xl font-extrabold text-white tracking-tight break-keep">
                {brandName}
              </h1>
              <p className="text-sm text-[#A8B0BE] mt-0.5">{hqName}</p>
            </div>

            <div className="flex items-center gap-4 sm:text-right shrink-0">
              <div>
                <span className="text-xs text-[#A8B0BE] block">현재 준비도</span>
                <span className="text-2xl font-extrabold text-[#F59E0B] tabular-nums">
                  {readinessScore}점
                </span>
              </div>
              <div className="h-9 w-px bg-white/10" />
              <div>
                <span className="text-xs text-[#A8B0BE] block">완료 영역</span>
                <span className="text-2xl font-extrabold text-white tabular-nums">
                  {completedCategoriesCount}
                  <span className="text-sm font-medium text-[#9CA3AF]"> / {totalCategoriesCount}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBD5E1] tabular-nums">
              <span>
                기본 <strong className="text-white">{totalQuestions}개</strong> 중{' '}
                <strong className="text-[#F59E0B]">{confirmedCount}개 확인</strong> · 미확인{' '}
                <strong className="text-white">{remainingUnverifiedCount}개</strong>
                {conditionalCount > 0 ? ` (조건부 ${conditionalCount}개 별도)` : ''}
              </span>
              {answeredCount !== confirmedCount && (
                <span className="text-[#A8B0BE]">모름 표시 포함 총 {answeredCount}개 응답</span>
              )}
            </div>
            <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#F59E0B] h-2 rounded-full transition-all duration-500"
                style={{ width: `${overallProgressPct}%` }}
              />
            </div>
          </div>

          {recommendedNextCategory && (
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B0C10] border border-[#F59E0B]/35 rounded-xl p-3.5 sm:p-4">
              <div className="min-w-0">
                <span className="text-xs font-extrabold text-[#F59E0B] block">
                  지금 바로 이어서 확인할 1순위 영역
                </span>
                <p className="text-sm font-bold text-white mt-0.5 break-keep">
                  {recommendedNextCategory.index} {recommendedNextCategory.label}
                  <span className="text-xs font-normal text-[#A8B0BE] ml-2">
                    ({recommendedNextCategory.answeredCount}/{recommendedNextCategory.totalCount} 문항 완료)
                  </span>
                </p>
              </div>
              <Link
                href={`/session/${sessionId}/survey?step=${recommendedNextCategory.step}`}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
              >
                {recommendedNextCategory.label} 점검하기
                <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>

        {/* 빠른 진단 완료 직후 예비 준비도 카드 (통일된 동일 점수 사용) */}
        {showTeaser && (
          <QuickResultTeaser
            sessionId={sessionId}
            readinessScore={readinessScore}
            overallProgressPct={overallProgressPct}
            confirmedCount={confirmedCount}
            totalQuestions={totalQuestions}
            ftcAutoCount={totalFtcAutoCount}
            recommendedNextCategory={recommendedNextCategory}
          />
        )}

        {/* 공정거래위원회 공식 정보공개서 지표 */}
        {ftcSummary ? (
          <div className="bg-[#13151C] rounded-2xl border border-[#F59E0B]/30 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-[#F59E0B]" />
                <h2 className="text-sm sm:text-base font-bold text-white">
                  공정거래위원회 {ftcSummary.year}년 공식 등록 수치
                </h2>
              </div>
              <span className="text-xs text-[#A8B0BE]">
                {ftcSummary.categoryLarge} · {ftcSummary.categoryMedium}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3.5">
                <p className="text-[#CBD5E1] mb-1">공식 가맹점 수</p>
                <p className="text-base font-extrabold text-white">
                  {ftcSummary.storeCount.toLocaleString()}개
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  {typeof ftcSummary.directStoreCount === 'number'
                    ? `직영 ${ftcSummary.directStoreCount}개 · 신규 +${ftcSummary.newCount}`
                    : `신규 +${ftcSummary.newCount} · 양도양수 ${ftcSummary.transferCount}`}
                </p>
              </div>
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3.5">
                <p className="text-[#CBD5E1] mb-1">해지·종료 (이탈)</p>
                <p
                  className={`text-base font-extrabold ${
                    ftcSummary.closureRatePct >= 12 ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {ftcSummary.closureCount}개 ({ftcSummary.closureRatePct}%)
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  종료 {ftcSummary.endCount} · 해지 {ftcSummary.cancelCount}
                </p>
              </div>
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3.5">
                <p className="text-[#CBD5E1] mb-1">공식 월평균 매출</p>
                <p className="text-base font-extrabold text-[#F59E0B]">
                  {ftcSummary.monthlyAvgSalesWon > 0
                    ? formatKRW(ftcSummary.monthlyAvgSalesWon)
                    : '미공시'}
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  {ftcSummary.annualAvgSalesWon > 0
                    ? `연 ${formatKRW(ftcSummary.annualAvgSalesWon)}`
                    : '신규/기준 미만'}
                </p>
              </div>
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3.5">
                <p className="text-[#CBD5E1] mb-1">등록 창업비 합계</p>
                <p className="text-base font-extrabold text-white">
                  {ftcSummary.totalStartupCostWon > 0
                    ? formatKRW(ftcSummary.totalStartupCostWon)
                    : '미공시'}
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  가맹 {formatKRW(ftcSummary.franchiseFeeWon)} · 보증 {formatKRW(ftcSummary.depositWon)}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#9CA3AF] mb-0.5">공정거래위원회 공식 정보공개서</p>
              <p className="text-sm text-[#CBD5E1] break-keep">
                {brandName}의 공정위 공시 수치를 찾지 못했거나 신규·미등록 브랜드입니다. 보유하신 정보공개서·계약서를 업로드해 점검할 수 있습니다.
              </p>
            </div>
            <Link
              href={`/compare?brands=${encodeURIComponent(brandName)}`}
              className="shrink-0 min-h-[44px] px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              비교표에서 검색
              <ArrowRight size={13} />
            </Link>
          </div>
        )}

        {/* AI 서류 스캔 진입 카드 */}
        <div className="bg-[#161820] rounded-2xl border border-[#F59E0B]/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] flex items-center justify-center shrink-0">
              <FileSearch size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                <span className="text-xs font-extrabold text-[#F59E0B] inline-flex items-center gap-1">
                  <Sparkles size={11} />
                  기간 한정 무료 AI 서류 스캔{promoEndDate ? ` (${promoEndDate})` : ''}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white break-keep">
                계약서 · 정보공개서 원문이 있다면 AI로 자동 대조하세요
              </h2>
              <p className="text-xs text-[#A8B0BE] mt-0.5 break-keep">
                PDF나 촬영 사진을 올리면 가맹비·로열티·위약금·리뉴얼 20개 조항을 자동 추출해 설문과 대조합니다.
              </p>
            </div>
          </div>
          <Link
            href={`/session/${sessionId}/upload`}
            className="shrink-0 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            AI 서류 스캔하기
            <ArrowRight size={15} />
          </Link>
        </div>

        {/* 카테고리 카드 그리드 (다음 추천 1개 강조 + 완료 체크·완료 일시 표시) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {categories.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.step as keyof typeof CATEGORY_ICON_MAP] ?? Wallet
            const scoreBadge = cat.answeredCount > 0 ? getScoreBadge(cat.score) : null
            const isRecommended = recommendedNextCategory?.step === cat.step
            const completedDateText = formatCompletedDate(cat.completedAt)

            return (
              <Link
                key={cat.step}
                href={`/session/${sessionId}/survey?step=${cat.step}`}
                className={`rounded-2xl border p-5 text-left transition-all duration-200 active:scale-[0.98] flex flex-col group ${
                  isRecommended
                    ? 'bg-[#181B26] border-[#F59E0B] ring-1 ring-[#F59E0B]/40 shadow-[0_16px_40px_-20px_rgba(245,158,11,0.35)]'
                    : 'bg-[#13151C] border-white/10 hover:border-[#F59E0B]/55'
                }`}
              >
                <div className="flex justify-between items-start w-full mb-3 gap-2">
                  <span className="text-lg font-black text-[#F59E0B] tabular-nums leading-none">
                    {cat.index}
                  </span>
                  {cat.completionPct === 100 ? (
                    <span className="inline-flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 size={12} />
                      완료
                    </span>
                  ) : isRecommended ? (
                    <span className="inline-flex items-center gap-1 bg-[#F59E0B] text-[#0B0C10] text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                      다음 추천
                    </span>
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-white/5 text-[#9CA3AF] group-hover:text-[#F59E0B] flex items-center justify-center transition-colors">
                      <Icon size={16} />
                    </div>
                  )}
                </div>

                <p className="font-bold text-white group-hover:text-[#F59E0B] transition-colors text-sm leading-tight mb-1">
                  {cat.label}
                </p>
                <p className="text-xs text-[#A8B0BE] leading-snug mb-2.5 min-h-[32px] break-keep">
                  {cat.desc}
                </p>

                {isRecommended && (
                  <p className="text-xs font-semibold text-[#FBBF24] mb-2">
                    다음 추천: {cat.index} {cat.label}
                  </p>
                )}

                {cat.completionPct === 100 && completedDateText && (
                  <p className="text-xs text-emerald-300/90 inline-flex items-center gap-1 mb-2">
                    <Clock size={12} />
                    {completedDateText} 완료
                  </p>
                )}

                {cat.ftcAutoCount > 0 && (
                  <p className="text-xs font-semibold text-emerald-400 mb-2">
                    공정위 공식 데이터 {cat.ftcAutoCount}건 자동 반영됨
                  </p>
                )}

                <div className="w-full bg-white/10 rounded-full h-1.5 mb-2 mt-auto overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full transition-all duration-500 ${
                      cat.completionPct === 100 ? 'bg-emerald-400' : 'bg-[#F59E0B]'
                    }`}
                    style={{ width: `${cat.completionPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs text-[#CBD5E1] tabular-nums">
                    {cat.answeredCount} / {cat.totalCount} 문항
                  </span>
                  {scoreBadge && (
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${scoreBadge.cls}`}
                    >
                      {scoreBadge.label}
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </div>

        {/* 리포트 보기 버튼 */}
        <div className="pt-2 pb-4 space-y-2.5">
          {reportError && (
            <div className="bg-rose-500/12 border border-rose-500/35 rounded-xl px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-start gap-2">
              <AlertCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
              <span>{reportError}</span>
            </div>
          )}
          {startedCount > 0 ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleReportClick}
                disabled={isReportLoading}
                className="flex-1 min-h-[52px] bg-[#F59E0B] text-[#0B0C10] font-bold py-3.5 px-5 rounded-xl text-base hover:bg-[#FBBF24] transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isReportLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    리포트 생성 중...
                  </>
                ) : (
                  <>
                    <BarChart3 size={18} />
                    {completedCategoriesCount === totalCategoriesCount
                      ? '최종 리포트 보기'
                      : '중간 점검 리포트 보기'}
                    <ArrowRight size={17} />
                  </>
                )}
              </button>
              {hasExistingReport && (
                <Link
                  href={`/session/${sessionId}/report`}
                  className="min-h-[52px] px-5 py-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-sm font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  저장된 리포트 열기
                  <ArrowRight size={15} />
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <button
                disabled
                className="w-full bg-white/6 border border-white/10 text-[#9CA3AF] font-semibold py-4 rounded-xl text-base cursor-not-allowed flex items-center justify-center gap-2"
              >
                <BarChart3 size={18} />
                리포트 보기
              </button>
              <p className="text-xs text-[#9CA3AF] text-center">
                카테고리를 1개 이상 답변하시면 중간 점검 리포트를 확인할 수 있습니다.
              </p>
            </div>
          )}
        </div>

        {newsSlot}
      </main>

      {/* 영역 완료 변화 피드백 플로팅 토스트 */}
      {justCompletedCategory && showToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 bg-[#161820]/95 backdrop-blur-md border border-emerald-500/45 rounded-2xl p-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)] flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-emerald-200 break-keep">
                {justCompletedCategory.label}{' '}
                {justCompletedSummary?.completionPct === 100 ? '완료' : '점검 반영'}
                {prevPct !== null && prevPct !== overallProgressPct
                  ? ` · 진행률 ${prevPct}% → ${overallProgressPct}%`
                  : ` · 진행률 ${overallProgressPct}%`}
                {prevScore !== null && scoreDelta !== null
                  ? ` · 준비도 ${prevScore}점 → ${readinessScore}점`
                  : ` · 준비도 ${readinessScore}점`}
              </p>
              <p className="text-[11px] sm:text-xs text-[#CBD5E1] break-keep">
                {justCompletedSummary
                  ? `${justCompletedCategory.label} ${justCompletedSummary.confirmedCount}개 확인 완료`
                  : `${justCompletedCategory.label} 반영`}
                {scoreDelta !== null ? ` (${scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta}점)` : ''}
                {recommendedNextCategory ? ` · 다음: ${recommendedNextCategory.label}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowToast(false)}
            className="text-[#9CA3AF] hover:text-white p-1 rounded-lg cursor-pointer shrink-0"
            aria-label="알림 닫기"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
