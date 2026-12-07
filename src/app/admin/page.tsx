export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { Activity, FileText, TrendingUp, Sparkles, PhoneCall } from 'lucide-react'
import type { ReportData, ConsultationLead } from '@/types'

type BrandRelation = { brand_name?: string } | Array<{ brand_name?: string }> | null | undefined
type ReportRelation =
  | { report_data?: ReportData; verdict?: string }
  | Array<{ report_data?: ReportData; verdict?: string }>
  | null
  | undefined

function getBrandName(brand: BrandRelation): string {
  if (!brand) return '알 수 없음'
  if (Array.isArray(brand)) return brand[0]?.brand_name || '알 수 없음'
  return brand.brand_name || '알 수 없음'
}

function getSessionScore(reports: ReportRelation): number | null {
  if (!reports) return null
  const first = Array.isArray(reports) ? reports[0] : reports
  const score = first?.report_data?.risk_result?.readiness_score
  return typeof score === 'number' ? score : null
}

export default async function AdminDashboardPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  if (!isAdminUser(user.email)) {
    console.warn(`[Admin] Unauthorized access attempt blocked`)
    redirect('/dashboard')
  }

  const adminDb = createSupabaseAdminClient()

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [
    { count: totalSessions },
    { count: todaySessions },
    { count: premiumSessions },
    { data: allSessions },
    { data: recentSessions },
    { data: allReports },
    { data: allProfiles },
  ] = await Promise.all([
    adminDb.from('brand_sessions').select('*', { count: 'exact', head: true }),
    adminDb
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', today.toISOString()),
    adminDb
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('is_premium', true),
    adminDb
      .from('brand_sessions')
      .select('brand_id, brand:brands(brand_name)')
      .order('created_at', { ascending: false })
      .limit(1000),
    adminDb
      .from('brand_sessions')
      .select(
        'id, created_at, user_id, status, is_premium, completion_pct, brand:brands(brand_name), reports(report_data, verdict)'
      )
      .order('created_at', { ascending: false })
      .limit(10),
    adminDb
      .from('reports')
      .select('session_id, report_data')
      .order('created_at', { ascending: false })
      .limit(200),
    adminDb.from('user_profiles').select('preferences').limit(1000),
  ])

  const optInUsersCount = (allProfiles ?? []).filter((p) => {
    const prefs = p.preferences as Record<string, unknown> | null
    return prefs?.marketing_opt_in === true || prefs?.marketing_opt_in === 'true'
  }).length

  let privateLeads: ConsultationLead[] = []
  try {
    const { data: leadBlob } = await adminDb.storage
      .from('documents')
      .download('_system/consultation_leads_v1.json')
    if (leadBlob) {
      const parsed = JSON.parse(await leadBlob.text()) as { leads?: ConsultationLead[] }
      if (Array.isArray(parsed.leads)) {
        privateLeads = parsed.leads
      }
    }
  } catch {
    // 아직 생성된 리드 파일이 없는 경우 무시
  }

  const legacyLeads: ConsultationLead[] = (allReports ?? [])
    .flatMap((r) => ((r.report_data as ReportData | null)?.lead_requests ?? []))
    .filter((l) => Boolean(l.contact_phone))

  const mergedLeadMap = new Map<string, ConsultationLead>()
  for (const l of [...legacyLeads, ...privateLeads]) {
    mergedLeadMap.set(l.id, l)
  }
  const allLeads: ConsultationLead[] = Array.from(mergedLeadMap.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  const brandCounts: Record<string, { name: string; count: number }> = {}
  if (allSessions) {
    allSessions.forEach((s) => {
      if (!s.brand_id || !s.brand) return
      const brandName = getBrandName(s.brand as BrandRelation)
      if (!brandCounts[s.brand_id]) {
        brandCounts[s.brand_id] = { name: brandName, count: 0 }
      }
      brandCounts[s.brand_id].count++
    })
  }

  const topBrands = Object.values(brandCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-baseline gap-2 mb-1.5">
          <span className="text-xs font-black tracking-wider text-[#F59E0B] uppercase">
            ADMIN OVERVIEW
          </span>
        </div>
        <h2 className="text-2xl font-extrabold text-[#F8FAFC] tracking-tight">대시보드 요약</h2>
        <p className="text-sm text-[#9CA3AF] mt-1">시스템의 전체 검증 세션 및 전환 현황을 모니터링합니다.</p>
      </div>

      {/* 핵심 지표 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#13151C] p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <FileText size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">총 검증 세션</p>
            <p className="text-2xl font-extrabold text-[#F8FAFC] tabular-nums mt-0.5">
              {totalSessions || 0}
            </p>
          </div>
        </div>

        <div className="bg-[#13151C] p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <Activity size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">오늘 생성된 세션</p>
            <p className="text-2xl font-extrabold text-[#F8FAFC] tabular-nums mt-0.5">
              {todaySessions || 0}
            </p>
          </div>
        </div>

        <div className="bg-[#13151C] p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <Sparkles size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">AI 서류 스캔 세션</p>
            <p className="text-2xl font-extrabold text-[#F59E0B] tabular-nums mt-0.5">
              {premiumSessions || 0}
            </p>
          </div>
        </div>

        <div className="bg-[#13151C] p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <PhoneCall size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">상담 리드 / 혜택 동의</p>
            <p className="text-2xl font-extrabold text-[#F59E0B] tabular-nums mt-0.5">
              {allLeads.length}
              <span className="text-xs font-semibold text-[#9CA3AF] ml-1.5">
                (동의 {optInUsersCount}명)
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* 전문가 검토 & 정책자금 리드 목록 */}
      <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-[#F8FAFC] flex items-center gap-2">
            <PhoneCall size={18} className="text-[#F59E0B]" />
            전문가 계약 검토 · 정책자금 상담 신청 리드
          </h3>
          <span className="text-xs text-[#9CA3AF] tabular-nums">총 {allLeads.length}건</span>
        </div>
        {allLeads.length === 0 ? (
          <p className="text-sm text-[#717784] py-4 text-center">아직 접수된 상담 신청 리드가 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#9CA3AF] bg-[#161820] border-b border-white/10">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg">구분</th>
                  <th className="px-4 py-3">브랜드 / 점수</th>
                  <th className="px-4 py-3">신청자 / 연락처</th>
                  <th className="px-4 py-3">희망 지역 · 시기 · 자본</th>
                  <th className="px-4 py-3">메모</th>
                  <th className="px-4 py-3 rounded-r-lg">신청 일시</th>
                </tr>
              </thead>
              <tbody>
                {allLeads.slice(0, 30).map((lead) => (
                  <tr key={lead.id} className="border-b border-white/8 last:border-0">
                    <td className="px-4 py-3.5">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30">
                        {lead.lead_type === 'legal_review'
                          ? '가맹거래사 검토'
                          : lead.lead_type === 'interior_quote'
                          ? '인테리어 비교견적'
                          : '정책자금 진단'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#F8FAFC] tabular-nums">
                      {lead.brand_name}{' '}
                      <span className="text-xs text-[#9CA3AF]">({lead.readiness_score}점)</span>
                    </td>
                    <td className="px-4 py-3.5 text-[#D1D5DB] tabular-nums">
                      {lead.contact_name} · {lead.contact_phone}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#CBD5E1] tabular-nums">
                      {[
                        lead.target_region,
                        lead.open_timeline,
                        lead.own_capital_man ? `자본 ${lead.own_capital_man.toLocaleString()}만` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#9CA3AF] max-w-[200px] truncate">
                      {lead.note || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#717784] tabular-nums">
                      {new Date(lead.created_at).toLocaleString('ko-KR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 최근 세션 목록 */}
        <div className="lg:col-span-2 bg-[#13151C] rounded-2xl border border-white/10 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-[#F8FAFC] flex items-center gap-2">
              <Activity size={18} className="text-[#F59E0B]" />
              최근 생성된 검증 세션
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#9CA3AF] uppercase bg-[#161820] border-b border-white/10">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg">브랜드명</th>
                  <th className="px-4 py-3">생성 일시</th>
                  <th className="px-4 py-3">상태 / 진행률</th>
                  <th className="px-4 py-3 rounded-r-lg">준비도 점수</th>
                </tr>
              </thead>
              <tbody>
                {recentSessions?.map((session) => {
                  const score = getSessionScore(session.reports as ReportRelation)
                  return (
                    <tr key={session.id} className="border-b border-white/8 last:border-0">
                      <td className="px-4 py-4 font-semibold text-[#F8FAFC]">
                        <div className="flex items-center gap-2">
                          <span>{getBrandName(session.brand as BrandRelation)}</span>
                          {session.is_premium && (
                            <span className="text-[10px] font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 px-1.5 py-0.5 rounded">
                              PRO
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[#9CA3AF] tabular-nums text-xs">
                        {new Date(session.created_at).toLocaleString('ko-KR')}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          {session.status === 'completed' ? (
                            <span className="px-2.5 py-1 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded-full text-xs font-semibold">
                              완료
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 rounded-full text-xs font-semibold">
                              진행중
                            </span>
                          )}
                          <span className="text-xs text-[#717784] tabular-nums">
                            {session.completion_pct ?? 0}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[#D1D5DB] font-semibold tabular-nums">
                        {score !== null ? `${score}점` : '-'}
                      </td>
                    </tr>
                  )
                })}
                {(!recentSessions || recentSessions.length === 0) && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[#717784]">
                      데이터가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 최다 조회 브랜드 */}
        <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6">
          <h3 className="font-bold text-[#F8FAFC] flex items-center gap-2 mb-6">
            <TrendingUp size={18} className="text-[#F59E0B]" />
            인기 검증 브랜드 TOP 5
          </h3>
          <ul className="space-y-3">
            {topBrands.map((b, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between p-3.5 bg-[#161820] border border-white/8 rounded-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 flex items-center justify-center bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 font-extrabold rounded-full text-xs tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <span className="font-medium text-[#F8FAFC] truncate">{b.name}</span>
                </div>
                <span className="text-sm font-bold text-[#F59E0B] tabular-nums shrink-0">
                  {b.count}건
                </span>
              </li>
            ))}
            {topBrands.length === 0 && (
              <li className="text-center text-[#717784] py-4 text-sm">데이터가 없습니다.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  )
}
