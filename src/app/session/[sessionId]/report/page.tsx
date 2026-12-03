import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import {
  VERDICT_CONFIG,
  SCORE_LEVEL_CONFIG,
  getScoreLevel,
  formatKRW,
} from '@/types'
import type { ReportData, RiskFlag } from '@/types'
import { AlertTriangle, HelpCircle, FileText, Home, ShieldAlert, ArrowLeft } from 'lucide-react'
import ShareButton from '@/components/report/ShareButton'
import PremiumUpsell from '@/components/report/PremiumUpsell'
import PremiumReportView from '@/components/report/PremiumReportView'
import { CopyButton } from '@/components/report/CopyButton'

interface Props {
  params: Promise<{ sessionId: string }>
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const level = getScoreLevel(score)
  const barColor =
    level === 'good'
      ? 'bg-[#059669]'
      : level === 'needs_check'
      ? 'bg-amber-500'
      : level === 'caution'
      ? 'bg-orange-500'
      : 'bg-rose-500'
  const textColor =
    level === 'good'
      ? 'text-[#059669] dark:text-[#34D399]'
      : level === 'needs_check'
      ? 'text-amber-600 dark:text-amber-400'
      : level === 'caution'
      ? 'text-orange-600 dark:text-orange-400'
      : 'text-rose-600 dark:text-rose-400'

  return (
    <div className="mb-4 last:mb-0">
      <div className="flex justify-between items-center mb-1.5">
        <span className="text-sm text-[#475569] dark:text-[#94A3B8] font-medium">{label}</span>
        <span className={`text-sm font-bold tabular-nums ${textColor}`}>{score}점</span>
      </div>
      <div className="w-full bg-[#E2E8F0] dark:bg-[#1E293B] rounded-full h-1.5 overflow-hidden">
        <div className={`h-1.5 rounded-full transition-all ${barColor}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  )
}

const SEVERITY_ICON: Record<string, React.ReactNode> = {
  critical: <AlertTriangle className="text-rose-500 shrink-0" size={16} />,
  warning: <AlertTriangle className="text-amber-500 shrink-0" size={16} />,
  info: <HelpCircle className="text-[#059669] dark:text-[#34D399] shrink-0" size={16} />,
}

export default async function ReportPage({ params }: Props) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { sessionId } = await params

  const [{ data: session }, { data: report }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('status, is_premium')
      .eq('id', sessionId)
      .single(),
    supabase
      .from('reports')
      .select('*')
      .eq('session_id', sessionId)
      .single(),
  ])

  if (!session) notFound()

  const isPremiumCompleted = session.is_premium === true

  if (!report) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex flex-col items-center justify-center px-4">
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-8 sm:p-10 border border-[#E2E8F0] dark:border-[#1E293B] text-center max-w-sm w-full">
          {session.status === 'in_progress' && (
            <div className="inline-flex items-center gap-1.5 mb-4 px-3 py-1 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900 text-xs font-semibold rounded-full">
              <AlertTriangle size={13} />
              일부 항목 미확인 (중간 점검)
            </div>
          )}
          <div className="w-12 h-12 bg-[#F1F4F8] dark:bg-[#182234] rounded-2xl flex items-center justify-center mx-auto mb-5 text-[#059669]">
            <FileText size={22} />
          </div>
          <p className="font-bold text-[#0F1C2E] dark:text-white mb-2">리포트가 아직 없습니다</p>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mb-6">
            설문을 진행한 뒤 리포트 보기를 누르면 자동으로 생성됩니다.
          </p>
          <Link
            href={`/session/${sessionId}`}
            className="block w-full bg-[#0F1C2E] dark:bg-[#059669] text-white py-3.5 rounded-xl text-sm font-semibold hover:bg-[#1A2C47] dark:hover:bg-[#047857] transition-colors"
          >
            카테고리 허브로 가기
          </Link>
        </div>
      </div>
    )
  }

  const reportData = report.report_data as ReportData
  const verdict = report.verdict as string
  const verdictCfg = VERDICT_CONFIG[verdict as keyof typeof VERDICT_CONFIG]
  const riskResult = reportData.risk_result
  const rawReport = reportData as ReportData & { flags?: RiskFlag[] }
  const flags = (rawReport.flags ?? [
    ...(reportData.top_issues ?? []),
    ...(reportData.discrepancies ?? []),
    ...(reportData.missing_items ?? []),
  ]) as RiskFlag[]
  const uniqueFlags = Array.from(new Map(flags.map((f: RiskFlag) => [f.title, f])).values()) as RiskFlag[]
  const followups = (reportData.followup_questions ?? []) as Array<{
    question_text: string
    context: string
  }>

  const criticalFlags = uniqueFlags.filter((f: RiskFlag) => f.severity === 'critical')
  const warningFlags = uniqueFlags.filter((f: RiskFlag) => f.severity === 'warning')
  const infoFlags = uniqueFlags.filter((f: RiskFlag) => f.severity === 'info')

  const shareUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/report/${report.share_token}`
  const readinessScore = riskResult?.readiness_score ?? 0
  const readinessLevel = getScoreLevel(readinessScore)
  const verdictBadgeCls =
    readinessLevel === 'good'
      ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-emerald-900'
      : readinessLevel === 'needs_check'
      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900'
      : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900'

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] print:bg-white print:max-w-none">
      {/* 상단 내비게이션 */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] print:hidden">
        <div className="max-w-3xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href={`/session/${sessionId}`}
            className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white inline-flex items-center gap-1.5 min-h-[40px] -ml-1"
          >
            <ArrowLeft size={16} />
            점검 허브
          </Link>
          <span className="font-bold text-sm text-[#0F1C2E] dark:text-white truncate max-w-[200px]">
            {reportData.brand?.brand_name || '검증 리포트'}
          </span>
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white"
          >
            대시보드
          </Link>
        </div>
      </header>

      {/* 프리미엄 뷰 */}
      {isPremiumCompleted && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-2">
          <PremiumReportView
            brandName={reportData.brand?.brand_name || '브랜드'}
            sessionId={sessionId}
            readinessScore={readinessScore}
          />
        </div>
      )}

      {/* 리포트 요약 헤더 */}
      <div className="bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 text-center">
          <p className="text-xs font-semibold text-[#059669] dark:text-[#34D399] mb-3">
            가맹계약 준비 상태 리포트
          </p>
          {session.status === 'in_progress' && (
            <div className="inline-flex items-center gap-1.5 mb-3 px-3 py-1 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 text-xs font-semibold rounded-full">
              <AlertTriangle size={13} />
              일부 항목 미확인 (중간 점검 리포트)
            </div>
          )}
          {reportData.brand?.brand_name && (
            <p className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8] mb-2">
              {reportData.brand.brand_name}
            </p>
          )}
          <div className="text-6xl sm:text-8xl font-extrabold text-[#0F1C2E] dark:text-white leading-none mb-5 tabular-nums tracking-tight">
            {readinessScore}
            <span className="text-2xl sm:text-3xl font-semibold text-[#64748B] dark:text-[#94A3B8] ml-1">
              점
            </span>
          </div>
          <div
            className={`inline-block font-semibold text-sm px-4 py-1.5 rounded-full border mb-5 break-keep ${verdictBadgeCls}`}
          >
            {verdictCfg?.title ?? verdict}
          </div>
          <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed max-w-lg mx-auto break-keep">
            {verdictCfg?.description}
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* 요약 3 카드 */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              count: criticalFlags.length,
              label: '즉시 확인',
              color: 'text-rose-600 dark:text-rose-400',
              bg: 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-900/60',
            },
            {
              count: warningFlags.length,
              label: '추가 확인',
              color: 'text-amber-600 dark:text-amber-400',
              bg: 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60',
            },
            {
              count: infoFlags.length,
              label: '참고 사항',
              color: 'text-[#059669] dark:text-[#34D399]',
              bg: 'bg-[#ECFDF5]/80 dark:bg-emerald-950/30 border-[#A7F3D0]/80 dark:border-emerald-900/60',
            },
          ].map((item) => (
            <div key={item.label} className={`${item.bg} border rounded-2xl p-3.5 sm:p-5 text-center`}>
              <div className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${item.color} mb-1`}>
                {item.count}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#94A3B8] font-semibold break-keep">
                {item.label}
              </div>
            </div>
          ))}
        </div>

        {/* 즉시 확인하세요 */}
        {criticalFlags.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <ShieldAlert size={17} className="text-rose-500" />
              <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base">즉시 확인하세요</h2>
            </div>
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-rose-200/80 dark:border-rose-900/60 divide-y divide-[#F1F4F8] dark:divide-[#1E293B]">
              {criticalFlags.map((flag: RiskFlag, i: number) => (
                <div key={i} className="px-5 py-4 sm:px-6 sm:py-5 flex gap-4 items-start">
                  <span className="text-base font-extrabold text-rose-300 dark:text-rose-800 leading-none mt-0.5 shrink-0 w-6 tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {SEVERITY_ICON.critical}
                      <p className="font-semibold text-[#0F1C2E] dark:text-white text-sm break-keep">
                        {flag.title}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed break-keep">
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
              <AlertTriangle size={17} className="text-amber-500" />
              <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base">추가 확인 권장</h2>
            </div>
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-amber-200/80 dark:border-amber-900/60 divide-y divide-[#F1F4F8] dark:divide-[#1E293B]">
              {warningFlags.map((flag: RiskFlag, i: number) => (
                <div key={i} className="px-5 py-4 sm:px-6 sm:py-5 flex gap-4 items-start">
                  <span className="text-base font-extrabold text-amber-300 dark:text-amber-800 leading-none mt-0.5 shrink-0 w-6 tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {SEVERITY_ICON.warning}
                      <p className="font-semibold text-[#0F1C2E] dark:text-white text-sm break-keep">
                        {flag.title}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed break-keep">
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
              <HelpCircle size={17} className="text-[#059669] dark:text-[#34D399]" />
              <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base">참고 사항</h2>
            </div>
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] divide-y divide-[#F1F4F8] dark:divide-[#1E293B]">
              {infoFlags.map((flag: RiskFlag, i: number) => (
                <div key={i} className="px-5 py-4 sm:px-6 flex gap-3 items-start">
                  {SEVERITY_ICON.info}
                  <div>
                    <p className="font-semibold text-[#0F1C2E] dark:text-white text-sm break-keep">
                      {flag.title}
                    </p>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-relaxed break-keep">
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
            <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base mb-1">본사에 확인할 질문</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
              미확인 항목을 바탕으로 자동 생성된 참고용 질문 리스트입니다.
            </p>
            <div className="space-y-3">
              {followups.slice(0, 7).map((q, i: number) => (
                <div
                  key={i}
                  className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] relative overflow-hidden"
                >
                  <span className="absolute right-4 top-3 text-5xl font-extrabold text-[#F1F4F8] dark:text-[#182234] leading-none tabular-nums select-none pointer-events-none">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="relative z-10">
                    <p className="font-semibold text-[#0F1C2E] dark:text-white text-sm sm:text-base mb-1.5 pr-12 leading-snug break-keep">
                      {q.question_text}
                    </p>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mb-4 leading-relaxed break-keep">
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
        <section className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B]">
          <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base mb-1">점수 상세</h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-5">
            브랜드 품질 평가가 아니라 현재까지 확인한 정보의 충실도입니다.
          </p>
          <ScoreBar label="계약 준비도" score={riskResult?.readiness_score ?? 0} />
          <ScoreBar label="정보 확인도" score={riskResult?.info_check_score ?? 0} />
          <ScoreBar label="본사 정보 투명성" score={riskResult?.hq_transparency_score ?? 0} />
          <ScoreBar label="계약조건 확인도" score={riskResult?.contract_check_score ?? 0} />
          <ScoreBar label="매출정보 확인도" score={riskResult?.sales_check_score ?? 0} />
          <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4 mt-5 flex justify-between items-center">
            <span className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">
              전체 미확인 위험도
            </span>
            <span
              className={`text-sm font-bold tabular-nums ${
                (riskResult?.total_missing_risk ?? 0) >= 60
                  ? 'text-rose-600 dark:text-rose-400'
                  : (riskResult?.total_missing_risk ?? 0) >= 40
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#059669] dark:text-[#34D399]'
              }`}
            >
              {riskResult?.total_missing_risk ?? 0}점
            </span>
          </div>
        </section>

        {/* 재무 상황 기준 분석 */}
        {reportData.user_situation && (
          <section className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B]">
            <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base mb-4">
              재무 상황 기준 분석
            </h2>
            <div className="divide-y divide-[#F1F4F8] dark:divide-[#1E293B] text-sm">
              {reportData.user_situation.own_capital && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">자기자본</span>
                  <span className="font-semibold text-[#0F1C2E] dark:text-white tabular-nums">
                    {formatKRW(reportData.user_situation.own_capital)}
                  </span>
                </div>
              )}
              {reportData.user_situation.monthly_loan_payment && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">월 대출 원리금</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                    {formatKRW(reportData.user_situation.monthly_loan_payment)}
                  </span>
                </div>
              )}
              {reportData.user_situation.monthly_living_cost && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">월 생활비</span>
                  <span className="font-semibold text-[#0F1C2E] dark:text-white tabular-nums">
                    {formatKRW(reportData.user_situation.monthly_living_cost)}
                  </span>
                </div>
              )}
              {reportData.user_situation.target_monthly_profit && (
                <div className="py-2.5 flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">목표 월 순수익</span>
                  <span className="font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
                    {formatKRW(reportData.user_situation.target_monthly_profit)}
                  </span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 프리미엄 업셀 */}
        {!isPremiumCompleted && <PremiumUpsell sessionId={sessionId} />}

        {/* 면책 고지 */}
        <div className="bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-5 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
          <p className="font-bold text-[#0F1C2E] dark:text-white mb-1 flex items-center gap-1.5">
            <AlertTriangle size={14} className="text-amber-500" />
            면책 안내
          </p>
          이 리포트는 사용자가 입력한 정보만을 기반으로 정리한 참고 자료입니다. 법률 자문이나 전문 컨설팅을 대체하지 않으며, 실제 계약 전 가맹거래사 또는 변호사의 검토를 권장합니다.
        </div>

        {/* 하단 액션 버튼 */}
        <div className="flex flex-col sm:flex-row gap-3 print:hidden">
          <ShareButton shareUrl={shareUrl} />
          <Link
            href={`/session/${sessionId}`}
            className="flex-1 bg-[#0F1C2E] dark:bg-[#059669] text-white font-semibold py-3.5 rounded-xl hover:bg-[#1A2C47] dark:hover:bg-[#047857] flex items-center justify-center gap-2 text-sm transition-all active:scale-[0.98]"
          >
            <FileText size={16} />
            {session.status === 'in_progress' ? '나머지 항목 마저 점검하기' : '답변 수정 및 재점검'}
          </Link>
        </div>
        <Link
          href="/dashboard"
          className="w-full bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#CBD5E1] font-semibold py-3.5 rounded-xl hover:bg-[#F1F4F8] dark:hover:bg-[#182234] flex items-center justify-center gap-2 text-sm transition-colors print:hidden"
        >
          <Home size={16} />
          대시보드로 돌아가기
        </Link>
      </div>
    </div>
  )
}
