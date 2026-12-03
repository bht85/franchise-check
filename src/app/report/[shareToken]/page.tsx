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
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] pb-16">
      {/* 공유 안내 배너 */}
      <div className="bg-[#13151C] border-b border-white/10 text-[#9CA3AF] text-center py-2.5 text-xs px-4 break-keep">
        공유 링크로 열람 중인 가맹검증 리포트입니다.{' '}
        <Link href="/" className="text-[#F59E0B] font-semibold hover:underline underline-offset-2 ml-1">
          가맹검증 바로가기
        </Link>
      </div>

      <div className="bg-[#13151C] border-b border-white/10 px-4 py-8">
        <div className="max-w-xl mx-auto">
          <p className="text-xs font-bold tracking-wide text-[#F59E0B] mb-1.5">
            {reportData.brand?.brand_name} / 입력 정보 기준
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#F8FAFC] leading-snug break-keep">
            {verdictCfg?.title ?? verdict}
          </h1>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
        <section className="bg-[#13151C] rounded-2xl p-6 border border-white/10">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={17} className="text-[#F59E0B]" />
            <h2 className="font-bold text-[#F8FAFC] text-base">확인 수준 점수</h2>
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

        {uniqueFlags.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert size={16} className="text-rose-400" />
              <h2 className="font-bold text-[#F8FAFC] text-sm">주요 확인 항목</h2>
            </div>
            {uniqueFlags.slice(0, 3).map((flag, i) => (
              <div
                key={i}
                className="bg-[#13151C] border border-rose-500/25 rounded-2xl p-4"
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

        <p className="text-xs text-[#717784] text-center leading-relaxed pt-2">
          이 리포트는 사용자가 입력한 정보 기준으로만 분석됩니다. 법률 자문이 아닙니다.
        </p>
      </div>
    </div>
  )
}
