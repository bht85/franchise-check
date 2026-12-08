import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BarChart3, ShieldAlert, HelpCircle, Wallet, ArrowRight } from 'lucide-react'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { VERDICT_CONFIG, getScoreLevel, formatKRW } from '@/types'
import type { ReportData, RiskFlag } from '@/types'
import FtcBenchmarkSection from '@/components/report/FtcBenchmarkSection'
import ScoreBreakdownSection from '@/components/report/ScoreBreakdownSection'
import { findFtcBrandRecord } from '@/lib/ftc-api'

interface Props {
  params: Promise<{ shareToken: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const supabase = createSupabaseAdminClient()
  const { shareToken } = await params
  const { data: report } = await supabase
    .from('reports')
    .select('report_data, verdict')
    .eq('share_token', shareToken)
    .maybeSingle()

  if (!report) {
    return {
      title: '가맹검증 공유 리포트',
      robots: { index: false, follow: false },
    }
  }

  const reportData = report.report_data as ReportData
  const brandName = reportData.brand?.brand_name || '프랜차이즈'
  const score = reportData.risk_result?.readiness_score ?? 0
  const verdictTitle =
    VERDICT_CONFIG[report.verdict as keyof typeof VERDICT_CONFIG]?.title ?? '검증 리포트'

  return {
    title: `${brandName} 가맹검증 브리핑 (${score}점) | 가맹검증`,
    description: `${verdictTitle} · 계약 서명 전 가족·동업자와 함께 핵심 확인 사항을 점검해 보세요.`,
    robots: { index: false, follow: false },
    openGraph: {
      title: `${brandName} 가맹계약 안전 브리핑 (${score}점)`,
      description: verdictTitle,
    },
  }
}

export default async function SharedReportPage({ params }: Props) {
  const supabase = createSupabaseAdminClient()
  const { shareToken } = await params

  const { data: report } = await supabase
    .from('reports')
    .select('*')
    .eq('share_token', shareToken)
    .single()

  if (!report) notFound()

  const reportData = report.report_data as ReportData
  const resolvedFtc =
    reportData.ftc_summary?.industryBenchmark !== undefined &&
    reportData.ftc_summary?.history !== undefined &&
    reportData.ftc_summary?.regionalStores !== undefined &&
    reportData.ftc_summary?.interiorCost !== undefined &&
    reportData.ftc_summary?.hqFinancial !== undefined &&
    reportData.ftc_summary?.lawViolation !== undefined
      ? reportData.ftc_summary
      : reportData.brand?.brand_name
      ? await findFtcBrandRecord(reportData.brand.brand_name, reportData.brand.hq_name).catch(
          () => reportData.ftc_summary ?? null
        )
      : reportData.ftc_summary ?? null
  const verdict = report.verdict as string
  const verdictCfg = VERDICT_CONFIG[verdict as keyof typeof VERDICT_CONFIG]
  const riskResult = reportData.risk_result
  const readinessScore = riskResult?.readiness_score ?? 0

  // 신규 스키마(flags) + 구 스키마(top_issues/discrepancies/missing_items) 모두 호환
  const rawFlags: RiskFlag[] =
    reportData.flags && reportData.flags.length > 0
      ? reportData.flags
      : [
          ...(reportData.top_issues ?? []),
          ...(reportData.discrepancies ?? []),
          ...(reportData.missing_items ?? []),
        ]
  const uniqueFlags = Array.from(new Map(rawFlags.map((f) => [f.title, f])).values())
  const followups = (reportData.followup_questions ?? []).slice(0, 3)
  const ownCapital = reportData.user_situation?.own_capital ?? 0

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] pb-16">
      {/* 공유 안내 배너 */}
      <div className="bg-[#13151C] border-b border-white/10 text-[#9CA3AF] text-center py-2.5 text-xs px-4 break-keep">
        가족·동업자와 함께 검토하는 가맹검증 공유 브리핑입니다.{' '}
        <Link href="/" className="text-[#F59E0B] font-semibold hover:underline underline-offset-2 ml-1">
          내 브랜드도 무료 점검하기
        </Link>
      </div>

      {/* 브리핑 헤더 카드 */}
      <div className="bg-[#13151C] border-b border-white/10 px-4 py-9">
        <div className="max-w-xl mx-auto text-center">
          <p className="text-xs font-black tracking-wider text-[#F59E0B] mb-2 uppercase">
            SHARED BRIEFING · {reportData.brand?.brand_name || '프랜차이즈'}
          </p>
          <div className="text-5xl sm:text-6xl font-extrabold text-[#F8FAFC] tabular-nums leading-none my-4">
            <span className="text-[#F59E0B]">{readinessScore}</span>
            <span className="text-xl font-semibold text-[#717784] ml-1">점</span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#F8FAFC] leading-snug break-keep mb-2">
            {verdictCfg?.title ?? verdict}
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] leading-relaxed break-keep">
            {verdictCfg?.description}
          </p>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
        {/* 점수 산출 근거 영수증 */}
        {reportData.score_explanation && (
          <ScoreBreakdownSection
            explanation={reportData.score_explanation}
            brandName={reportData.brand?.brand_name}
          />
        )}

        {/* 공정위 공식 데이터 & 동종 업종 평균 비교 */}
        {resolvedFtc && <FtcBenchmarkSection ftc={resolvedFtc} />}

        {/* 확인 수준 점수 */}
        <section className="bg-[#13151C] rounded-2xl p-6 border border-white/10">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={17} className="text-[#F59E0B]" />
            <h2 className="font-bold text-[#F8FAFC] text-base">핵심 확인 지표</h2>
          </div>
          {[
            ['계약 준비도', riskResult?.readiness_score],
            ['정보 확인도', riskResult?.info_check_score],
            ['계약조건 확인도', riskResult?.contract_check_score],
            ['매출정보 확인도', riskResult?.sales_check_score],
          ].map(([label, score]) => {
            const s = Number(score ?? 0)
            const level = getScoreLevel(s)
            const barCls =
              level === 'good'
                ? 'bg-emerald-500'
                : level === 'needs_check'
                ? 'bg-[#F59E0B]'
                : 'bg-rose-500'
            return (
              <div key={label as string} className="mb-3.5 last:mb-0">
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-[#9CA3AF]">{label as string}</span>
                  <span className="font-bold text-[#F8FAFC] tabular-nums">{s}점</span>
                </div>
                <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                  <div className={`h-1.5 rounded-full ${barCls}`} style={{ width: `${s}%` }} />
                </div>
              </div>
            )
          })}
        </section>

        {/* 자본 기준 요약 */}
        {ownCapital > 0 && (
          <section className="bg-[#13151C] rounded-2xl p-5 border border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Wallet size={17} className="text-[#F59E0B]" />
              <span className="text-sm text-[#9CA3AF]">검토 기준 자기자본</span>
            </div>
            <span className="text-sm font-bold text-[#F8FAFC] tabular-nums">
              {formatKRW(ownCapital)}
            </span>
          </section>
        )}

        {/* 주요 확인 및 주의 항목 */}
        {uniqueFlags.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert size={16} className="text-rose-400" />
              <h2 className="font-bold text-[#F8FAFC] text-sm">
                서명 전 함께 확인해야 할 핵심 사항 ({uniqueFlags.length}건)
              </h2>
            </div>
            {uniqueFlags.slice(0, 5).map((flag, i) => (
              <div
                key={i}
                className={`bg-[#13151C] border rounded-2xl p-4 ${
                  flag.severity === 'critical' ? 'border-rose-500/30' : 'border-[#F59E0B]/25'
                }`}
              >
                <p className="text-sm font-semibold text-[#F8FAFC] break-keep">
                  {flag.title}
                </p>
                <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed break-keep">
                  {flag.description}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* 본사에 꼭 물어볼 질문 TOP 3 */}
        {followups.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <HelpCircle size={16} className="text-[#F59E0B]" />
              <h2 className="font-bold text-[#F8FAFC] text-sm">본사 상담 시 필수 확인 질문</h2>
            </div>
            <div className="bg-[#13151C] border border-white/10 rounded-2xl divide-y divide-white/8">
              {followups.map((q, idx) => (
                <div key={idx} className="p-4">
                  <p className="text-xs font-bold text-[#F59E0B] mb-1 tabular-nums">
                    Q0{idx + 1}
                  </p>
                  <p className="text-sm text-[#F8FAFC] leading-snug break-keep">
                    {q.question_text}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 바이럴 유입 CTA */}
        <div className="bg-[#161820] border border-[#F59E0B]/30 rounded-2xl p-5 text-center">
          <p className="text-sm font-bold text-[#F8FAFC] mb-1 break-keep">
            비교 중인 다른 프랜차이즈 브랜드도 있으신가요?
          </p>
          <p className="text-xs text-[#9CA3AF] mb-4 break-keep">
            첫 번째 브랜드 가맹계약 준비도 점검은 무료로 바로 진행할 수 있습니다.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-xs sm:text-sm px-5 py-3 rounded-xl transition-colors"
          >
            무료로 다른 브랜드 점검해보기
            <ArrowRight size={15} />
          </Link>
        </div>

        <p className="text-xs text-[#717784] text-center leading-relaxed pt-2 break-keep">
          이 리포트는 입력된 정보 기준으로만 분석된 참고 자료이며 법률 자문이 아닙니다.
        </p>
      </div>
    </div>
  )
}
