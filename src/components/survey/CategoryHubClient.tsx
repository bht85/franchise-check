'use client'

import { useState, useMemo, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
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
} from 'lucide-react'
import { formatKRW, type Question, type QuestionAnswer } from '@/types'
import { QuestionEngine } from '@/lib/question-engine'
import QuickResultTeaser from '@/components/survey/QuickResultTeaser'
import { trackFunnelEvent } from '@/lib/analytics'
import type { FtcBrandSummary } from '@/lib/ftc-api'

const CATEGORIES = [
  { index: '01', step: 1, label: '나의 창업 상황', icon: Wallet, desc: '자금 규모, 경험, 운영 방식' },
  { index: '02', step: 3, label: '본사 상담 내용', icon: Handshake, desc: '상담 내용 및 본사 신뢰도' },
  { index: '03', step: 4, label: '투자금/비용 확인', icon: Coins, desc: '초기 투자비용 및 월 고정비' },
  { index: '04', step: 5, label: '매출/수익 확인', icon: TrendingUp, desc: '예상 매출 및 손익분기점' },
  { index: '05', step: 6, label: '계약조건 확인', icon: FileSignature, desc: '계약 기간, 위약금, 갱신 조건' },
  { index: '06', step: 7, label: '본사/가맹점 확인', icon: SearchCheck, desc: '실제 가맹점 방문 및 본사 검증' },
] as const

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

interface Props {
  sessionId: string
  brandName: string
  hqName: string
  ftcSummary?: FtcBrandSummary | null
  initialQuestions: Question[]
  initialAnswers: QuestionAnswer[]
  justCompletedStep: number | null
  hasExistingReport?: boolean
  newsSlot?: ReactNode
  showTeaser?: boolean
}

export default function CategoryHubClient({
  sessionId,
  brandName,
  hqName,
  ftcSummary,
  initialQuestions,
  initialAnswers,
  justCompletedStep,
  hasExistingReport = false,
  newsSlot,
  showTeaser,
}: Props) {
  const router = useRouter()
  const [isReportLoading, setIsReportLoading] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)
  const [showBanner, setShowBanner] = useState(true)

  const answersMap = useMemo(() => {
    const map: Record<string, QuestionAnswer> = {}
    for (const a of initialAnswers) {
      map[a.question_id] = a
    }
    return map
  }, [initialAnswers])

  const categoryStats = useMemo(() => {
    const engine = new QuestionEngine({
      questions: initialQuestions,
      answers: answersMap,
    })
    const activeQueue = engine.buildQueue()

    return CATEGORIES.map((cat) => {
      const questions = activeQueue.filter((q) => q.step_number === cat.step)
      const totalCount = questions.length
      const answeredCount = questions.filter((q) => answersMap[q.id] !== undefined).length
      const ftcAutoCount = questions.filter(
        (q) =>
          answersMap[q.id]?.source_type === 'disclosure_doc' &&
          answersMap[q.id]?.answer_state === 'confirmed'
      ).length
      const completionPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0

      const totalWeight = questions.reduce((s, q) => s + q.risk_weight, 0)
      const scoredWeight = questions.reduce((s, q) => {
        const a = answersMap[q.id]
        if (!a || a.answer_state === 'not_checked') return s
        const unverifiedVal = [
          'unknown',
          'not_checked',
          'not_requested',
          'requested_not_received',
        ].includes(String(a.answer_value ?? ''))
        if (a.answer_state === 'confirmed' && !unverifiedVal) return s + q.risk_weight
        return s + q.risk_weight * 0.35
      }, 0)
      const score = totalWeight > 0 ? Math.round((scoredWeight / totalWeight) * 100) : 0

      return { ...cat, totalCount, answeredCount, ftcAutoCount, completionPct, score }
    })
  }, [initialQuestions, answersMap])

  const startedCount = categoryStats.filter((c) => c.completionPct > 0).length
  const completedCount = categoryStats.filter((c) => c.completionPct === 100).length
  const justCompletedCategory = justCompletedStep
    ? CATEGORIES.find((c) => c.step === justCompletedStep)
    : null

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

  const activeVisibleCount = categoryStats.reduce((sum, c) => sum + c.totalCount, 0)
  const totalMasterCount = initialQuestions.length
  const conditionalCount = Math.max(0, totalMasterCount - activeVisibleCount)

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white flex flex-col">
      <header className="sticky top-0 z-30 h-16 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/dashboard"
            className="text-sm font-medium text-[#9CA3AF] hover:text-white transition-colors inline-flex items-center gap-1.5 min-h-[40px] -ml-1"
          >
            <ArrowLeft size={16} />
            대시보드
          </Link>
          <span className="font-bold text-white text-sm sm:text-base truncate max-w-[180px] sm:max-w-[260px]">
            {brandName}
          </span>
          <div className="w-16" />
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-7 space-y-5">
        {/* 브랜드 정보 & 전체 진행률 */}
        <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-white/10">
            <div>
              <span className="text-xs font-bold text-[#F59E0B] block mb-1">검증 중인 브랜드</span>
              <h1 className="text-2xl font-extrabold text-white tracking-tight">{brandName}</h1>
              <p className="text-sm text-[#9CA3AF] mt-0.5">{hqName}</p>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs text-[#9CA3AF] block">완료된 영역</span>
              <span className="text-xl font-extrabold text-[#F59E0B] tabular-nums">
                {completedCount}
                <span className="text-sm font-medium text-[#717784]"> / {CATEGORIES.length}</span>
              </span>
            </div>
          </div>

          <div className="pt-4">
            <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-[#F59E0B] h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${(completedCount / CATEGORIES.length) * 100}%` }}
              />
            </div>
            <p className="text-xs text-[#9CA3AF] mt-2 tabular-nums">
              {startedCount}개 영역 시작됨 / {completedCount}개 완료 ·{' '}
              <span className="text-[#CBD5E1]">
                기본 {activeVisibleCount}개 항목 표시
                {conditionalCount > 0 ? ` (응답에 따라 세부 ${conditionalCount}문항 추가 · 총 ${totalMasterCount}항목)` : ''}
              </span>
            </p>
          </div>
        </div>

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
              <span className="text-xs text-[#9CA3AF]">
                {ftcSummary.categoryLarge} · {ftcSummary.categoryMedium}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3">
                <p className="text-[#9CA3AF] mb-1">공식 가맹점 수</p>
                <p className="text-base font-extrabold text-white">
                  {ftcSummary.storeCount.toLocaleString()}개
                </p>
                <p className="text-[11px] text-[#717784] mt-0.5">
                  {typeof ftcSummary.directStoreCount === 'number'
                    ? `직영 ${ftcSummary.directStoreCount}개 · 신규 +${ftcSummary.newCount}`
                    : `신규 +${ftcSummary.newCount} · 양도양수 ${ftcSummary.transferCount}`}
                </p>
              </div>
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3">
                <p className="text-[#9CA3AF] mb-1">해지·종료 (이탈)</p>
                <p
                  className={`text-base font-extrabold ${
                    ftcSummary.closureRatePct >= 12 ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {ftcSummary.closureCount}개 ({ftcSummary.closureRatePct}%)
                </p>
                <p className="text-[11px] text-[#717784] mt-0.5">
                  종료 {ftcSummary.endCount} · 해지 {ftcSummary.cancelCount}
                </p>
              </div>
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3">
                <p className="text-[#9CA3AF] mb-1">공식 월평균 매출</p>
                <p className="text-base font-extrabold text-[#F59E0B]">
                  {ftcSummary.monthlyAvgSalesWon > 0
                    ? formatKRW(ftcSummary.monthlyAvgSalesWon)
                    : '미공시'}
                </p>
                <p className="text-[11px] text-[#717784] mt-0.5">
                  {ftcSummary.annualAvgSalesWon > 0
                    ? `연 ${formatKRW(ftcSummary.annualAvgSalesWon)}`
                    : '신규/기준 미만'}
                </p>
              </div>
              <div className="bg-[#161820] border border-white/8 rounded-xl p-3">
                <p className="text-[#9CA3AF] mb-1">등록 창업비 합계</p>
                <p className="text-base font-extrabold text-white">
                  {ftcSummary.totalStartupCostWon > 0
                    ? formatKRW(ftcSummary.totalStartupCostWon)
                    : '미공시'}
                </p>
                <p className="text-[11px] text-[#717784] mt-0.5">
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
                <span className="text-[11px] font-extrabold text-[#F59E0B] inline-flex items-center gap-1">
                  <Sparkles size={11} />
                  기간 한정 무료 AI 서류 스캔
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white break-keep">
                계약서 · 정보공개서 원문이 있다면 AI로 자동 대조하세요
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5 break-keep">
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

        {showTeaser && <QuickResultTeaser questions={initialQuestions} answers={initialAnswers} />}

        {justCompletedCategory && showBanner && (
          <div className="bg-emerald-500/12 border border-emerald-500/30 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-300">
              <CheckCircle2 size={17} className="shrink-0" />
              <span>{justCompletedCategory.label} 점검을 완료했습니다. 다음 영역을 선택하세요.</span>
            </div>
            <button
              onClick={() => setShowBanner(false)}
              className="text-emerald-300 hover:text-white p-1.5 rounded-lg cursor-pointer"
              aria-label="닫기"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* 카테고리 카드 그리드 (Link 프리패칭 · 모바일 1열 스택) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {categoryStats.map((cat) => {
            const Icon = cat.icon
            const scoreBadge = cat.answeredCount > 0 ? getScoreBadge(cat.score) : null

            return (
              <Link
                key={cat.step}
                href={`/session/${sessionId}/survey?step=${cat.step}`}
                className="bg-[#13151C] rounded-2xl border border-white/10 p-5 text-left hover:border-[#F59E0B]/55 transition-all duration-200 active:scale-[0.98] flex flex-col group"
              >
                <div className="flex justify-between items-start w-full mb-3.5">
                  <span className="text-lg font-black text-[#F59E0B] tabular-nums leading-none">
                    {cat.index}
                  </span>
                  {cat.completionPct === 100 ? (
                    <span className="inline-flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 size={11} />
                      완료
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
                <p className="text-xs text-[#9CA3AF] leading-snug mb-2.5 min-h-[32px] break-keep">
                  {cat.desc}
                </p>
                {cat.ftcAutoCount > 0 && (
                  <p className="text-[11px] font-semibold text-emerald-400 mb-2.5">
                    공정위 공식 데이터 {cat.ftcAutoCount}건 자동 반영됨
                  </p>
                )}

                <div className="w-full bg-white/10 rounded-full h-1.5 mb-2 mt-auto overflow-hidden">
                  <div
                    className="bg-[#F59E0B] h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${cat.completionPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs text-[#9CA3AF] tabular-nums">
                    {cat.answeredCount} / {cat.totalCount} 문항
                  </span>
                  {scoreBadge && (
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${scoreBadge.cls}`}>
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
                    {completedCount === CATEGORIES.length ? '최종 리포트 보기' : '중간 점검 리포트 보기'}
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
                className="w-full bg-white/6 border border-white/10 text-[#717784] font-semibold py-4 rounded-xl text-base cursor-not-allowed flex items-center justify-center gap-2"
              >
                <BarChart3 size={18} />
                리포트 보기
              </button>
              <p className="text-xs text-[#717784] text-center">
                카테고리를 1개 이상 답변하시면 중간 점검 리포트를 확인할 수 있습니다.
              </p>
            </div>
          )}
        </div>

        {newsSlot}
      </main>
    </div>
  )
}
