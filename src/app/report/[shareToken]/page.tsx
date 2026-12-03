import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BarChart3, ShieldAlert } from 'lucide-react'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { VERDICT_CONFIG, getScoreLevel } from '@/types'
import type { ReportData, RiskFlag } from '@/types'

interface Props {
  params: Promise<{ shareToken: string }>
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
  const verdict = report.verdict as string
  const verdictCfg = VERDICT_CONFIG[verdict as keyof typeof VERDICT_CONFIG]
  const riskResult = reportData.risk_result
  const flags: RiskFlag[] = [
    ...(reportData.top_issues ?? []),
    ...(reportData.discrepancies ?? []),
  ]
  const uniqueFlags = Array.from(new Map(flags.map((f) => [f.title, f])).values())

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] pb-16">
      {/* 공유 안내 배너 */}
      <div className="bg-[#0F1C2E] text-slate-200 text-center py-2.5 text-xs px-4 break-keep">
        공유 링크로 열람 중인 가맹검증 리포트입니다.{' '}
        <Link href="/" className="text-[#34D399] font-semibold underline underline-offset-2 ml-1">
          가맹검증 바로가기
        </Link>
      </div>

      <div className="bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 py-8">
        <div className="max-w-xl mx-auto">
          <p className="text-xs font-semibold text-[#059669] dark:text-[#34D399] mb-1.5">
            {reportData.brand?.brand_name} / 입력 정보 기준
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F1C2E] dark:text-white leading-snug break-keep">
            {verdictCfg.title}
          </h1>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
        <section className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={17} className="text-[#059669] dark:text-[#34D399]" />
            <h2 className="font-bold text-[#0F1C2E] dark:text-white text-base">확인 수준 점수</h2>
          </div>
          {[
            ['계약 준비도', riskResult?.readiness_score],
            ['정보 확인도', riskResult?.info_check_score],
            ['매출정보 확인도', riskResult?.sales_check_score],
          ].map(([label, score]) => {
            const s = Number(score ?? 0)
            const level = getScoreLevel(s)
            const barCls =
              level === 'good'
                ? 'bg-[#059669]'
                : level === 'needs_check'
                ? 'bg-amber-500'
                : 'bg-rose-500'
            return (
              <div key={label as string} className="mb-3.5 last:mb-0">
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-[#475569] dark:text-[#94A3B8]">{label as string}</span>
                  <span className="font-bold text-[#0F1C2E] dark:text-white tabular-nums">{s}점</span>
                </div>
                <div className="w-full bg-[#E2E8F0] dark:bg-[#1E293B] rounded-full h-1.5 overflow-hidden">
                  <div className={`h-1.5 rounded-full ${barCls}`} style={{ width: `${s}%` }} />
                </div>
              </div>
            )
          })}
        </section>

        {uniqueFlags.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert size={16} className="text-rose-500" />
              <h2 className="font-bold text-[#0F1C2E] dark:text-white text-sm">주요 확인 항목</h2>
            </div>
            {uniqueFlags.slice(0, 3).map((flag, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#111827] border border-rose-200/80 dark:border-rose-900/60 rounded-2xl p-4"
              >
                <p className="text-sm font-semibold text-[#0F1C2E] dark:text-white break-keep">
                  {flag.title}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 leading-relaxed break-keep">
                  {flag.description}
                </p>
              </div>
            ))}
          </section>
        )}

        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] text-center leading-relaxed pt-2">
          이 리포트는 사용자가 입력한 정보 기준으로만 분석됩니다. 법률 자문이 아닙니다.
        </p>
      </div>
    </div>
  )
}
