import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { syncFtcOfficialAnswersForSession } from '@/lib/ftc-auto-answers'
import { computeUnifiedSessionSummary } from '@/lib/session-readiness'
import {
  VERDICT_CONFIG,
  getScoreLevel,
  formatKRW,
} from '@/types'
import type { Brand, DocumentExtraction, QuestionAnswer, ReportData, RiskFlag } from '@/types'
import {
  AlertTriangle,
  HelpCircle,
  FileText,
  FileCheck2,
  Home,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ListChecks,
  Target,
} from 'lucide-react'
import ShareButton from '@/components/report/ShareButton'
import SessionProgressHeader from '@/components/session/SessionProgressHeader'
import PremiumUpsell from '@/components/report/PremiumUpsell'
import PremiumReportView from '@/components/report/PremiumReportView'
import ConsultationLeadCard from '@/components/report/ConsultationLeadCard'
import FtcBenchmarkSection from '@/components/report/FtcBenchmarkSection'
import ScoreBreakdownSection from '@/components/report/ScoreBreakdownSection'
import { CopyButton } from '@/components/report/CopyButton'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { isAdminUser } from '@/lib/security'
import { isFounderProfileComplete } from '@/lib/user-matching'

interface Props {
  params: Promise<{ sessionId: string }>
  searchParams: Promise<{ profile_required?: string; ai_quota?: string }>
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const level = getScoreLevel(score)
  const barColor =
    level === 'good'
      ? 'bg-emerald-500'
      : level === 'needs_check'
      ? 'bg-[#F59E0B]'
      : level === 'caution'
      ? 'bg-orange-500'
      : 'bg-rose-500'
  const textColor =
    level === 'good'
      ? 'text-emerald-400 print:text-emerald-700'
      : level === 'needs_check'
      ? 'text-[#F59E0B] print:text-amber-700'
      : level === 'caution'
      ? 'text-orange-400 print:text-orange-700'
      : 'text-rose-400 print:text-rose-700'

  return (
    <div className="mb-4 last:mb-0">
      <div className="flex justify-between items-center mb-1.5">
        <span className="text-sm text-[#9CA3AF] print:text-slate-600 font-medium">{label}</span>
        <span className={`text-sm font-bold tabular-nums ${textColor}`}>{score}점</span>
      </div>
      <div className="w-full bg-white/10 print:bg-slate-200 rounded-full h-1.5 overflow-hidden">
        <div className={`h-1.5 rounded-full transition-all ${barColor}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  )
}

const SEVERITY_ICON: Record<string, React.ReactNode> = {
  critical: <AlertTriangle className="text-rose-400 print:text-rose-600 shrink-0" size={16} />,
  warning: <AlertTriangle className="text-[#F59E0B] print:text-amber-600 shrink-0" size={16} />,
  info: <HelpCircle className="text-[#F59E0B] print:text-amber-700 shrink-0" size={16} />,
}

export default async function ReportPage({ params, searchParams }: Props) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ sessionId }, sp] = await Promise.all([params, searchParams])

  const [
    { data: session },
    { data: report },
    { data: profile },
    allQuestions,
    answersResult,
    docsResult,
  ] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*)')
      .eq('id', sessionId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('reports')
      .select('*')
      .eq('session_id', sessionId)
      .single(),
    supabase
      .from('user_profiles')
      .select('preferences')
      .eq('user_id', user.id)
      .maybeSingle(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
    supabase
      .from('documents')
      .select('id, document_extractions(*)')
      .eq('session_id', sessionId)
      .eq('parse_status', 'done'),
  ])

  const userPrefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const profileComplete = isAdminUser(user.email) || isFounderProfileComplete(userPrefs)
  const profileRequired = sp.profile_required === '1'
  const aiQuotaReached = sp.ai_quota === 'reached'

  if (!session) notFound()

  const isPremiumCompleted = session.is_premium === true

  if (!report) {
    return (
      <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] flex flex-col items-center justify-center px-4">
        <div className="bg-[#13151C] rounded-2xl p-8 sm:p-10 border border-white/10 text-center max-w-sm w-full">
          {session.status === 'in_progress' && (
            <div className="inline-flex items-center gap-1.5 mb-4 px-3 py-1 bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 text-xs font-semibold rounded-full">
              <AlertTriangle size={13} />
              일부 항목 미확인 (중간 점검)
            </div>
          )}
          <div className="w-12 h-12 bg-[#161820] border border-white/10 rounded-2xl flex items-center justify-center mx-auto mb-5 text-[#F59E0B]">
            <FileText size={22} />
          </div>
          <p className="font-bold text-[#F8FAFC] mb-2">리포트가 아직 없습니다</p>
          <p className="text-sm text-[#9CA3AF] mb-6 break-keep">
            설문을 진행한 뒤 리포트 보기를 누르면 자동으로 생성됩니다.
          </p>
          <Link
            href={`/session/${sessionId}`}
            className="block w-full bg-[#F59E0B] text-[#0B0C10] py-3.5 rounded-xl text-sm font-bold hover:bg-[#FBBF24] transition-colors"
          >
            카테고리 허브로 가기
          </Link>
        </div>
      </div>
    )
  }

  const reportData = report.report_data as ReportData
  const sessionBrand = (session.brand ?? reportData.brand) as Brand
  const cachedFtc = (reportData.ftc_summary ?? null) as unknown as
    | import('@/lib/ftc-api').FtcBrandSummary
    | null
  const resolvedFtc =
    reportData.ftc_summary?.industryBenchmark !== undefined &&
    reportData.ftc_summary?.history !== undefined &&
    reportData.ftc_summary?.regionalStores !== undefined &&
    reportData.ftc_summary?.interiorCost !== undefined &&
    reportData.ftc_summary?.hqFinancial !== undefined &&
    reportData.ftc_summary?.lawViolation !== undefined
      ? cachedFtc
      : sessionBrand?.brand_name
      ? await findFtcBrandRecord(sessionBrand.brand_name, sessionBrand.hq_name).catch(
          () => cachedFtc
        )
      : cachedFtc

  const flatExtractions: DocumentExtraction[] = []
  for (const doc of docsResult.data ?? []) {
    const exts = (doc.document_extractions ?? []) as DocumentExtraction[]
    for (const ext of exts) {
      if (ext.confidence !== 'not_found' && ext.extracted_value?.trim()) {
        flatExtractions.push(ext)
      }
    }
  }

  const syncedAnswers = await syncFtcOfficialAnswersForSession({
    sessionId,
    ftc: resolvedFtc,
    allQuestions,
    existingAnswers: (answersResult.data ?? []) as QuestionAnswer[],
  })

  const unifiedSummary = computeUnifiedSessionSummary({
    sessionId,
    brand: sessionBrand,
    questions: allQuestions,
    answers: syncedAnswers,
    extractions: flatExtractions,
    ftcSummary: resolvedFtc,
  })

  // 기존 리포트 점수가 예전 기준이면 새 통일 기준으로 자동 재계산·동기화
  const storedScore = reportData.risk_result?.readiness_score
  const liveOutput = unifiedSummary.riskOutput
  if (storedScore !== unifiedSummary.readinessScore) {
    try {
      const admin = createSupabaseAdminClient()
      const refreshedReportData: ReportData = {
        ...reportData,
        risk_result: liveOutput.result,
        score_explanation: liveOutput.scoreExplanation,
        flags: liveOutput.flags as RiskFlag[],
        top_issues: (liveOutput.flags as RiskFlag[]).filter((f) => f.severity === 'critical'),
        discrepancies: (liveOutput.flags as RiskFlag[]).filter((f) => f.flag_type === 'discrepancy'),
        missing_items: (liveOutput.flags as RiskFlag[]).filter((f) => f.flag_type === 'missing_critical'),
        followup_questions: liveOutput.followupQuestions as import('@/types').FollowupQuestion[],
        negotiation_message: liveOutput.negotiationMessage,
        verdict: liveOutput.verdict,
      }
      await admin
        .from('reports')
        .update({ report_data: refreshedReportData, verdict: liveOutput.verdict })
        .eq('id', report.id)
    } catch {
      // 동기화 실패 시에도 화면은 재계산된 최신 점수를 표시
    }
  }

  const verdict = liveOutput.verdict
  const verdictCfg = VERDICT_CONFIG[verdict as keyof typeof VERDICT_CONFIG]
  const riskResult = liveOutput.result
  const scoreExplanation = liveOutput.scoreExplanation
  const uniqueFlags = Array.from(
    new Map((liveOutput.flags as RiskFlag[]).map((f: RiskFlag) => [f.title, f])).values()
  ) as RiskFlag[]
  const followups = liveOutput.followupQuestions as Array<{
    question_text: string
    context: string
  }>

  const criticalFlags = uniqueFlags.filter((f: RiskFlag) => f.severity === 'critical')
  const warningFlags = uniqueFlags.filter((f: RiskFlag) => f.severity === 'warning')
  const infoFlags = uniqueFlags.filter((f: RiskFlag) => f.severity === 'info')

  const shareUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/report/${report.share_token}`
  const readinessScore = unifiedSummary.readinessScore
  const readinessLevel = getScoreLevel(readinessScore)
  const {
    overallProgressPct,
    answeredCount,
    confirmedCount,
    totalQuestions,
    conditionalCount,
    completedCategoriesCount,
    totalCategoriesCount,
    recommendedNextCategory,
    confirmedItems,
    missingItemsSorted,
    nextThreeActions,
  } = unifiedSummary
  const remainingUnverifiedCount = missingItemsSorted.length
  const verdictBadgeCls =
    readinessLevel === 'good'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-200'
      : readinessLevel === 'needs_check'
      ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30 print:bg-amber-50 print:text-amber-800 print:border-amber-200'
      : 'bg-rose-500/15 text-rose-300 border-rose-500/30 print:bg-rose-50 print:text-rose-700 print:border-rose-200'

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] print:bg-white print:text-slate-900 print:max-w-none">
      {/* 상단 고정 진행바 (허브·설문·리포트 동일 지표) */}
      <SessionProgressHeader
        backHref={`/session/${sessionId}?hub=1`}
        backLabel="점검 허브"
        title={sessionBrand?.brand_name || '검증 리포트'}
        subtitle={
          completedCategoriesCount < totalCategoriesCount ? '중간 점검 리포트' : '최종 종합 리포트'
        }
        overallPct={overallProgressPct}
        answeredCount={answeredCount}
        totalQuestions={totalQuestions}
        completedCategories={completedCategoriesCount}
        totalCategories={totalCategoriesCount}
        readinessScore={readinessScore}
        rightSlot={
          <Link
            href="/dashboard"
            className="hidden sm:inline-block text-xs font-semibold text-[#9CA3AF] hover:text-white transition-colors"
          >
            대시보드
          </Link>
        }
      />

      {/* 프리미엄 뷰 */}
      {isPremiumCompleted && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-2">
          <PremiumReportView
            brandName={sessionBrand?.brand_name || '브랜드'}
            sessionId={sessionId}
            readinessScore={readinessScore}
            reportData={reportData}
          />
        </div>
      )}

      {/* 리포트 요약 헤더 */}
      <div className="bg-[#13151C] border-b border-white/10 print:bg-white print:border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 text-center">
          <p className="text-xs font-black tracking-wider text-[#F59E0B] mb-2 uppercase">
            나의 계약 서명 준비도 리포트
          </p>
          {scoreExplanation?.brandBenchmarkGrade && (
            <div className="mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/12 text-emerald-300 border border-emerald-500/30 print:bg-emerald-50 print:text-emerald-800">
                {sessionBrand?.brand_name} {scoreExplanation.brandBenchmarkGrade.label}
              </span>
            </div>
          )}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 mb-3 px-3.5 py-1.5 bg-[#0B0C10] border border-white/12 text-xs font-semibold text-[#CBD5E1] rounded-full print:bg-slate-100 print:text-slate-700 tabular-nums">
            <span>
              기본 {totalQuestions}개 중 <strong className="text-[#F59E0B]">{confirmedCount}개 확인</strong> · 미확인{' '}
              <strong className="text-white print:text-slate-900">{remainingUnverifiedCount}개</strong>
              {conditionalCount > 0 ? ` (조건부 ${conditionalCount}개 별도)` : ''}
            </span>
            <span className="text-white/25">·</span>
            <span>
              전체 <strong className="text-[#F59E0B]">{overallProgressPct}%</strong> · 완료 영역{' '}
              <strong className="text-white print:text-slate-900">{completedCategoriesCount}/{totalCategoriesCount}</strong>
            </span>
          </div>
          {sessionBrand?.brand_name && (
            <p className="text-sm font-semibold text-[#A8B0BE] print:text-slate-600 mb-2">
              {sessionBrand.brand_name} · 현재 통합 준비도
            </p>
          )}
          <div className="text-6xl sm:text-8xl font-extrabold text-[#F8FAFC] print:text-slate-900 leading-none mb-5 tabular-nums tracking-tight">
            <span className="text-[#F59E0B] print:text-amber-600">{readinessScore}</span>
            <span className="text-2xl sm:text-3xl font-semibold text-[#9CA3AF] print:text-slate-500 ml-1">
              점
            </span>
          </div>
          <div
            className={`inline-block font-semibold text-sm px-4 py-1.5 rounded-full border mb-4 break-keep ${verdictBadgeCls}`}
          >
            {verdictCfg?.title ?? verdict}
          </div>
          <p className="text-sm sm:text-base text-[#CBD5E1] print:text-slate-600 leading-relaxed max-w-lg mx-auto break-keep">
            {verdictCfg?.description}
          </p>

          {recommendedNextCategory && (
            <div className="mt-6 flex justify-center print:hidden">
              <Link
                href={`/session/${sessionId}/survey?step=${recommendedNextCategory.step}`}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                다음 항목 점검하기: {recommendedNextCategory.label}
                <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* 요약 3 카드 */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              count: criticalFlags.length,
              label: '즉시 확인',
              color: 'text-rose-400 print:text-rose-700',
              bg: 'bg-rose-500/10 border-rose-500/25 print:bg-rose-50 print:border-rose-200',
            },
            {
              count: warningFlags.length,
              label: '추가 확인',
              color: 'text-[#F59E0B] print:text-amber-700',
              bg: 'bg-[#F59E0B]/10 border-[#F59E0B]/25 print:bg-amber-50 print:border-amber-200',
            },
            {
              count: confirmedCount,
              label: '확인 완료 항목',
              color: 'text-emerald-400 print:text-emerald-700',
              bg: 'bg-emerald-500/10 border-emerald-500/25 print:bg-emerald-50 print:border-emerald-200',
            },
          ].map((item) => (
            <div key={item.label} className={`${item.bg} border rounded-2xl p-3.5 sm:p-5 text-center`}>
              <div className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${item.color} mb-1`}>
                {item.count}
              </div>
              <div className="text-xs text-[#CBD5E1] print:text-slate-600 font-semibold break-keep">
                {item.label}
              </div>
            </div>
          ))}
        </div>

        {/* ── 덩어리 ③: 다음에 확인할 3개 (즉시 이동 액션 카드) ── */}
        {nextThreeActions.length > 0 && (
          <section className="bg-[#161820] print:bg-white rounded-2xl p-5 sm:p-6 border border-[#F59E0B]/40 print:border-amber-300 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold text-[#F59E0B] inline-flex items-center gap-1.5 mb-1">
                  <Target size={14} />
                  STEP 3 · 우선 확인 추천
                  {recommendedNextCategory && (
                    <span className="text-[#FBBF24]">
                      · 다음 1순위: {recommendedNextCategory.label} ({recommendedNextCategory.answeredCount}/
                      {recommendedNextCategory.totalCount})
                    </span>
                  )}
                </span>
                <h2 className="font-extrabold text-white print:text-slate-900 text-base sm:text-lg">
                  다음에 확인할 3개
                </h2>
                <p className="text-xs text-[#A8B0BE] print:text-slate-600 mt-0.5">
                  위험도가 높은 미확인 항목부터 누르면 해당 질문으로 바로 이동해 준비도 점수가 즉시 올라갑니다.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {nextThreeActions.map((item, idx) => (
                <div
                  key={item.questionKey}
                  className="bg-[#0B0C10] print:bg-slate-50 border border-white/12 print:border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black text-[#F59E0B] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                          item.riskLevel === 'high'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                            : item.riskLevel === 'medium'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                            : 'bg-white/8 text-[#CBD5E1] border-white/15'
                        }`}
                      >
                        {item.riskLevel === 'high'
                          ? '위험도 높음'
                          : item.riskLevel === 'medium'
                          ? '확인 권장'
                          : '참고'}
                      </span>
                      <span className="text-xs text-[#A8B0BE]">{item.categoryLabel}</span>
                      <span className="text-xs font-bold text-emerald-400 tabular-nums">
                        확인 시 +{item.estimatedGainScore}점 예상
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white print:text-slate-900 break-keep">
                      {item.questionText}
                    </p>
                  </div>
                  <Link
                    href={item.href}
                    className="shrink-0 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors print:hidden"
                  >
                    바로 확인하기
                    <ArrowRight size={14} />
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── 덩어리 ①: 지금까지 확인한 것 (완료 항목 요약 + 점수 산출 근거) ── */}
        <section className="bg-[#13151C] print:bg-white rounded-2xl p-5 sm:p-6 border border-white/10 print:border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-extrabold text-emerald-400 inline-flex items-center gap-1.5 mb-1">
                <ListChecks size={14} />
                STEP 1 · 확인 완료 요약
              </span>
              <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base sm:text-lg">
                지금까지 확인한 것 ({confirmedItems.length}건)
              </h2>
            </div>
            <span className="text-xs font-bold text-[#CBD5E1] print:text-slate-600 tabular-nums">
              {completedCategoriesCount}/{totalCategoriesCount}개 영역 완료
            </span>
          </div>

          {confirmedItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {confirmedItems.slice(0, 14).map((item) => (
                <div
                  key={item.questionKey}
                  className="bg-[#0B0C10] print:bg-slate-50 border border-white/8 print:border-slate-200 rounded-xl p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#A8B0BE]">
                    <span>{item.categoryLabel}</span>
                    {item.sourceLabel && (
                      <span className="text-emerald-400 font-semibold">{item.sourceLabel}</span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-white print:text-slate-900 line-clamp-1">
                    {item.questionText}
                  </p>
                  <p className="text-xs font-bold text-[#F59E0B] print:text-amber-700 truncate">
                    ✓ {item.displayValue}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#A8B0BE]">아직 확인 완료로 기록된 항목이 없습니다.</p>
          )}
        </section>

        {/* 점수 산출 근거 영수증 */}
        {scoreExplanation && (
          <ScoreBreakdownSection
            explanation={scoreExplanation}
            brandName={sessionBrand?.brand_name}
          />
        )}

        {/* ── 덩어리 ②: 아직 모르는 것 (미확인 항목 위험도 순 + 탐지 플래그) ── */}
        {missingItemsSorted.length > 0 && (
          <section className="bg-[#13151C] print:bg-white rounded-2xl p-5 sm:p-6 border border-white/10 print:border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold text-rose-400 inline-flex items-center gap-1.5 mb-1">
                  <AlertTriangle size={14} />
                  STEP 2 · 미확인 항목 (위험도 순)
                </span>
                <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base sm:text-lg">
                  아직 모르는 것 ({remainingUnverifiedCount}건)
                </h2>
                <p className="text-xs text-[#A8B0BE] mt-0.5 tabular-nums">
                  기본 {totalQuestions}개 중 {confirmedCount}개 확인 · 미확인 {remainingUnverifiedCount}개
                  {conditionalCount > 0 ? ` (조건부 ${conditionalCount}개 별도)` : ''}
                </p>
              </div>
            </div>

            <div className="divide-y divide-white/8 print:divide-slate-200 border border-white/8 rounded-xl bg-[#0B0C10] print:bg-slate-50 max-h-96 overflow-y-auto">
              {missingItemsSorted.slice(0, 12).map((item) => (
                <div
                  key={item.questionKey}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-bold ${
                          item.riskLevel === 'high'
                            ? 'text-rose-400'
                            : item.riskLevel === 'medium'
                            ? 'text-[#F59E0B]'
                            : 'text-[#A8B0BE]'
                        }`}
                      >
                        {item.riskLevel === 'high'
                          ? '● 고위험'
                          : item.riskLevel === 'medium'
                          ? '● 주의'
                          : '○ 참고'}
                      </span>
                      <span className="text-[#A8B0BE]">{item.categoryLabel}</span>
                      {item.answerState === 'unknown' && (
                        <span className="text-amber-300 font-semibold">(모름 표시)</span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-white print:text-slate-900 break-keep">
                      {item.questionText}
                    </p>
                  </div>
                  <Link
                    href={item.href}
                    className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-bold text-[#F59E0B] inline-flex items-center gap-1 print:hidden"
                  >
                    점검 →
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 공정위 공식 데이터 & 동종 업종 평균 비교 */}
        {resolvedFtc && <FtcBenchmarkSection ftc={resolvedFtc} />}

        {/* 즉시 확인하세요 */}
        {criticalFlags.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <ShieldAlert size={17} className="text-rose-400 print:text-rose-600" />
              <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">즉시 확인하세요</h2>
            </div>
            <div className="bg-[#13151C] print:bg-white rounded-2xl border border-rose-500/25 print:border-rose-200 divide-y divide-white/8 print:divide-slate-200">
              {criticalFlags.map((flag: RiskFlag, i: number) => (
                <div key={i} className="px-5 py-4 sm:px-6 sm:py-5 flex gap-4 items-start">
                  <span className="text-base font-extrabold text-rose-400/70 print:text-rose-400 leading-none mt-0.5 shrink-0 w-6 tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {SEVERITY_ICON.critical}
                      <p className="font-semibold text-[#F8FAFC] print:text-slate-900 text-sm break-keep">
                        {flag.title}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-[#9CA3AF] print:text-slate-600 leading-relaxed break-keep">
                      {flag.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 추가 확인 권장 */}
        {warningFlags.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={17} className="text-[#F59E0B]" />
              <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">추가 확인 권장</h2>
            </div>
            <div className="bg-[#13151C] print:bg-white rounded-2xl border border-[#F59E0B]/25 print:border-amber-200 divide-y divide-white/8 print:divide-slate-200">
              {warningFlags.map((flag: RiskFlag, i: number) => (
                <div key={i} className="px-5 py-4 sm:px-6 sm:py-5 flex gap-4 items-start">
                  <span className="text-base font-extrabold text-[#F59E0B]/70 print:text-amber-500 leading-none mt-0.5 shrink-0 w-6 tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {SEVERITY_ICON.warning}
                      <p className="font-semibold text-[#F8FAFC] print:text-slate-900 text-sm break-keep">
                        {flag.title}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-[#9CA3AF] print:text-slate-600 leading-relaxed break-keep">
                      {flag.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 참고 사항 */}
        {infoFlags.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <HelpCircle size={17} className="text-[#F59E0B]" />
              <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base">참고 사항</h2>
            </div>
            <div className="bg-[#13151C] print:bg-white rounded-2xl border border-white/10 print:border-slate-200 divide-y divide-white/8 print:divide-slate-200">
              {infoFlags.map((flag: RiskFlag, i: number) => (
                <div key={i} className="px-5 py-4 sm:px-6 flex gap-3 items-start">
                  {SEVERITY_ICON.info}
                  <div>
                    <p className="font-semibold text-[#F8FAFC] print:text-slate-900 text-sm break-keep">
                      {flag.title}
                    </p>
                    <p className="text-xs sm:text-sm text-[#9CA3AF] print:text-slate-600 mt-0.5 leading-relaxed break-keep">
                      {flag.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 본사에 확인할 질문 */}
        {followups.length > 0 && (
          <section>
            <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base mb-1">
              본사에 확인할 질문
            </h2>
            <p className="text-xs text-[#9CA3AF] print:text-slate-600 mb-4">
              미확인 항목을 바탕으로 자동 생성된 참고용 질문 리스트입니다.
            </p>
            <div className="space-y-3">
              {followups.slice(0, 7).map((q, i: number) => (
                <div
                  key={i}
                  className="bg-[#13151C] print:bg-white rounded-2xl p-5 sm:p-6 border border-white/10 print:border-slate-200 relative overflow-hidden"
                >
                  <span className="absolute right-4 top-3 text-5xl font-extrabold text-[#F59E0B]/15 print:text-slate-200 leading-none tabular-nums select-none pointer-events-none">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="relative z-10">
                    <p className="font-semibold text-[#F8FAFC] print:text-slate-900 text-sm sm:text-base mb-1.5 pr-12 leading-snug break-keep">
                      {q.question_text}
                    </p>
                    <p className="text-xs sm:text-sm text-[#9CA3AF] print:text-slate-600 mb-4 leading-relaxed break-keep">
                      {q.context}
                    </p>
                    <CopyButton text={q.question_text} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 점수 상세 */}
        <section className="bg-[#13151C] print:bg-white rounded-2xl p-6 border border-white/10 print:border-slate-200">
          <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base mb-1">점수 상세</h2>
          <p className="text-xs text-[#9CA3AF] print:text-slate-600 mb-5">
            브랜드 품질 평가가 아니라 현재까지 확인한 정보의 충실도입니다.
          </p>
          <ScoreBar label="계약 준비도" score={riskResult?.readiness_score ?? 0} />
          <ScoreBar label="정보 확인도" score={riskResult?.info_check_score ?? 0} />
          <ScoreBar label="본사 정보 투명성" score={riskResult?.hq_transparency_score ?? 0} />
          <ScoreBar label="계약조건 확인도" score={riskResult?.contract_check_score ?? 0} />
          <ScoreBar label="매출정보 확인도" score={riskResult?.sales_check_score ?? 0} />
          <div className="border-t border-white/10 print:border-slate-200 pt-4 mt-5 flex justify-between items-center">
            <span className="text-sm font-semibold text-[#9CA3AF] print:text-slate-700">
              전체 미확인 위험도
            </span>
            <span
              className={`text-sm font-bold tabular-nums ${
                (riskResult?.total_missing_risk ?? 0) >= 60
                  ? 'text-rose-400 print:text-rose-700'
                  : (riskResult?.total_missing_risk ?? 0) >= 40
                  ? 'text-[#F59E0B] print:text-amber-700'
                  : 'text-emerald-400 print:text-emerald-700'
              }`}
            >
              {riskResult?.total_missing_risk ?? 0}점
            </span>
          </div>
        </section>

        {/* 재무 상황 기준 분석 */}
        {reportData.user_situation && (
          <section className="bg-[#13151C] print:bg-white rounded-2xl p-6 border border-white/10 print:border-slate-200">
            <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base mb-4">
              재무 상황 기준 분석
            </h2>
            <div className="divide-y divide-white/8 print:divide-slate-200 text-sm">
              {reportData.user_situation.own_capital && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#9CA3AF] print:text-slate-600">자기자본</span>
                  <span className="font-semibold text-[#F8FAFC] print:text-slate-900 tabular-nums">
                    {formatKRW(reportData.user_situation.own_capital)}
                  </span>
                </div>
              )}
              {reportData.user_situation.monthly_loan_payment && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#9CA3AF] print:text-slate-600">월 대출 원리금</span>
                  <span className="font-semibold text-[#F59E0B] print:text-amber-700 tabular-nums">
                    {formatKRW(reportData.user_situation.monthly_loan_payment)}
                  </span>
                </div>
              )}
              {reportData.user_situation.monthly_living_cost && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#9CA3AF] print:text-slate-600">월 생활비</span>
                  <span className="font-semibold text-[#F8FAFC] print:text-slate-900 tabular-nums">
                    {formatKRW(reportData.user_situation.monthly_living_cost)}
                  </span>
                </div>
              )}
              {reportData.user_situation.target_monthly_profit && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#9CA3AF] print:text-slate-600">목표 월 순수익</span>
                  <span className="font-semibold text-[#F59E0B] print:text-amber-700 tabular-nums">
                    {formatKRW(reportData.user_situation.target_monthly_profit)}
                  </span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 프리미엄 업셀 */}
        {!isPremiumCompleted && (
          <PremiumUpsell
            sessionId={sessionId}
            brandName={reportData.brand?.brand_name || '이 브랜드'}
            criticalCount={criticalFlags.length}
            warningCount={warningFlags.length}
            profileComplete={profileComplete}
            profileRequired={profileRequired}
            aiQuotaReached={aiQuotaReached}
            initialPrefs={userPrefs}
          />
        )}

        {/* 전문가 계약 검토 · 정책자금 · 인테리어 · 오픈패키지 연결 리드 카드 */}
        <ConsultationLeadCard
          sessionId={sessionId}
          sourceChannel="report"
          brandName={reportData.brand?.brand_name || '검토 브랜드'}
          defaultCapitalMan={
            reportData.user_situation?.own_capital && reportData.user_situation.own_capital > 0
              ? Math.round(reportData.user_situation.own_capital / 10000)
              : undefined
          }
          hasFinancialGap={uniqueFlags.some((f) => f.flag_type === 'financial_risk')}
          hasInteriorAlert={uniqueFlags.some(
            (f) => f.title.includes('인테리어') || f.title.includes('별도 공사')
          )}
          existingLeads={reportData.lead_requests ?? []}
        />

        {/* 계약 체결 전 필수 수령 서류 · 현장 확인처 */}
        <section className="bg-[#13151C] print:bg-white rounded-2xl p-6 border border-white/10 print:border-slate-200 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-[#F8FAFC] print:text-slate-900 text-base flex items-center gap-2">
              <FileCheck2 size={17} className="text-[#F59E0B] print:text-amber-600" />
              계약 14일 전 필수 수령 서류 · 현장 확인처
            </h2>
            <Link
              href="/resources"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] print:hidden"
            >
              외부 확인처 바로가기
              <ExternalLink size={12} />
            </Link>
          </div>
          <div className="divide-y divide-white/8 print:divide-slate-200 text-xs sm:text-sm">
            <div className="py-2.5">
              <p className="font-semibold text-[#F8FAFC] print:text-slate-900">
                1. 정보공개서 · 가맹계약서 · 인근 가맹점 현황문서
              </p>
              <p className="text-[#9CA3AF] print:text-slate-600 mt-0.5 leading-relaxed break-keep">
                계약 서명일 최소 14일 전(가맹거래사·변호사 자문 시 7일 전) 반드시 본사로부터 서면 또는 이메일로 교부받아 숙고기간을 지키세요.
              </p>
            </div>
            <div className="py-2.5">
              <p className="font-semibold text-[#F8FAFC] print:text-slate-900">
                2. 예상매출액 산정서
                {resolvedFtc && resolvedFtc.storeCount >= 100 && (
                  <span className="ml-2 inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B]">
                    법적 서면 의무 대상 (가맹점 {resolvedFtc.storeCount.toLocaleString()}개)
                  </span>
                )}
              </p>
              <p className="text-[#9CA3AF] print:text-slate-600 mt-0.5 leading-relaxed break-keep">
                {resolvedFtc && resolvedFtc.storeCount >= 100
                  ? '가맹점 100개 이상 중대형 본부이므로 점포 예정지 기준 예상매출액 산정서를 서면으로 받아야 합니다. 구두 매출 설명만 믿고 서명하지 마세요.'
                  : resolvedFtc && resolvedFtc.storeCount > 0
                  ? `공정위 기준 가맹점 ${resolvedFtc.storeCount.toLocaleString()}개 브랜드로 법적 서면 의무 예외 대상일 수 있으나, 구두 매출 약속은 법적 효력이 없으므로 인근 매장 매출 근거 문서를 꼭 요청하세요.`
                  : '가맹점 100개 이상 중대형 가맹본부는 예상매출액 산정서 서면 제공이 법적 의무입니다. 구두 설명이 아닌 문서로 받으세요.'}
              </p>
            </div>
            <div className="py-2.5">
              <p className="font-semibold text-[#F8FAFC] print:text-slate-900">
                3. 입점 상가 등기부등본 · 건축물대장
              </p>
              <p className="text-[#9CA3AF] print:text-slate-600 mt-0.5 leading-relaxed break-keep">
                상가 임대차 계약 직전 대법원 인터넷등기소(근저당·압류)와 정부24 건축물대장(일반·휴게음식점 영업신고 가능 용도·위반건축물 여부)을 최종 확인하세요.
              </p>
            </div>
          </div>
        </section>

        {/* 면책 고지 */}
        <div className="bg-[#13151C] print:bg-slate-50 border border-white/10 print:border-slate-200 rounded-2xl p-5 text-xs text-[#9CA3AF] print:text-slate-600 leading-relaxed break-keep">
          <p className="font-bold text-[#F8FAFC] print:text-slate-900 mb-1 flex items-center gap-1.5">
            <AlertTriangle size={14} className="text-[#F59E0B]" />
            면책 안내
          </p>
          이 리포트는 사용자가 입력한 정보만을 기반으로 정리한 참고 자료입니다. 법률 자문이나 전문 컨설팅을 대체하지 않으며, 실제 계약 전 가맹거래사 또는 변호사의 검토를 권장합니다.
        </div>

        {/* 하단 액션 버튼 (원형 허브 복귀 대신 다음 미완료 영역 질문으로 직행) */}
        <div className="flex flex-col sm:flex-row gap-3 print:hidden">
          <ShareButton shareUrl={shareUrl} />
          {recommendedNextCategory ? (
            <Link
              href={`/session/${sessionId}/survey?step=${recommendedNextCategory.step}`}
              className="flex-1 min-h-[48px] bg-[#F59E0B] text-[#0B0C10] font-extrabold py-3.5 px-5 rounded-xl hover:bg-[#FBBF24] flex items-center justify-center gap-2 text-sm transition-all active:scale-[0.98]"
            >
              <FileText size={16} />
              다음 항목 점검하기: {recommendedNextCategory.label}
              <ArrowRight size={16} />
            </Link>
          ) : (
            <Link
              href={`/session/${sessionId}?hub=1`}
              className="flex-1 min-h-[48px] bg-[#F59E0B] text-[#0B0C10] font-bold py-3.5 px-5 rounded-xl hover:bg-[#FBBF24] flex items-center justify-center gap-2 text-sm transition-all active:scale-[0.98]"
            >
              <CheckCircle2 size={16} />
              답변 수정 및 재점검
            </Link>
          )}
        </div>
        <Link
          href="/dashboard"
          className="w-full bg-[#13151C] border border-white/10 text-[#9CA3AF] hover:text-[#F8FAFC] font-semibold py-3.5 rounded-xl hover:bg-[#161820] flex items-center justify-center gap-2 text-sm transition-colors print:hidden"
        >
          <Home size={16} />
          대시보드로 돌아가기
        </Link>
      </div>
    </div>
  )
}
