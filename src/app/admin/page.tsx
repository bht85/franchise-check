export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { loadAdminSnapshot } from '@/lib/admin-data'
import {
  Activity,
  FileText,
  TrendingUp,
  Sparkles,
  PhoneCall,
  Users,
  ArrowRight,
  Download,
} from 'lucide-react'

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

  const snapshot = await loadAdminSnapshot()
  const {
    totalUsers,
    optInUsersCount,
    capitalKnownCount,
    totalSessions,
    todaySessions,
    premiumSessions,
    allLeads,
    topBrands,
    funnelStats,
    recentSessions,
  } = snapshot

  const funnelStages = [
    { key: 'brand_search', label: '브랜드 검색' },
    { key: 'brand_view', label: '상세 조회' },
    { key: 'compare_add', label: '비교 추가' },
    { key: 'calculator_complete', label: '계산기 완료' },
    { key: 'login_click', label: '로그인 클릭' },
    { key: 'login_complete', label: '로그인 완료' },
    { key: 'condition_complete', label: '조건 입력 완료' },
    { key: 'verification_start', label: '검증 시작' },
    { key: 'verification_complete', label: '설문 완료' },
    { key: 'report_generated', label: '리포트 생성' },
    { key: 'lead_apply', label: '분야 신청' },
  ] as const

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-2 mb-1.5">
            <span className="text-xs font-black tracking-wider text-[#F59E0B] uppercase">
              ADMIN OVERVIEW
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-[#F8FAFC] tracking-tight">대시보드 요약</h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            전체 가입 회원 DB, 검증 세션 및 상담 전환 현황을 한눈에 모니터링합니다.
          </p>
        </div>

        <Link
          href="/admin/members"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold text-xs sm:text-sm transition-colors shrink-0"
        >
          <Users size={16} />
          수집 회원 · 창업 DB 보기 ({totalUsers}명)
          <ArrowRight size={15} />
        </Link>
      </div>

      {/* 핵심 지표 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Link
          href="/admin/members"
          className="bg-[#13151C] p-6 rounded-2xl border border-[#F59E0B]/30 hover:border-[#F59E0B] transition-colors flex items-center gap-4"
        >
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <Users size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">수집 회원 (이메일 DB)</p>
            <p className="text-2xl font-extrabold text-[#F59E0B] tabular-nums mt-0.5">
              {totalUsers}
              <span className="text-xs font-semibold text-[#9CA3AF] ml-1.5">
                (자본·지역 {capitalKnownCount}명)
              </span>
            </p>
          </div>
        </Link>

        <div className="bg-[#13151C] p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <FileText size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">총 검증 세션 / 오늘</p>
            <p className="text-2xl font-extrabold text-[#F8FAFC] tabular-nums mt-0.5">
              {totalSessions}
              <span className="text-xs font-semibold text-[#9CA3AF] ml-1.5">
                (+{todaySessions} 오늘)
              </span>
            </p>
          </div>
        </div>

        <div className="bg-[#13151C] p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
            <Sparkles size={22} />
          </div>
          <div>
            <p className="text-xs text-[#9CA3AF] font-medium">AI 서류 스캔 세션</p>
            <p className="text-2xl font-extrabold text-[#F8FAFC] tabular-nums mt-0.5">
              {premiumSessions}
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

      {/* 전환 퍼널 KPI · UTM 요약 */}
      <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-bold text-[#F8FAFC] flex items-center gap-2">
            <TrendingUp size={18} className="text-[#F59E0B]" />
            무료 프로모션 퍼널 전환 현황 (최근 2,000건 기준)
          </h3>
          {!funnelStats.available && (
            <span className="text-xs text-[#F59E0B]">
              funnel_events SQL 적용 전 (Vercel 로그에는 실시간 기록 중)
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {funnelStages.map((stage) => (
            <div key={stage.key} className="bg-[#161820] border border-white/8 rounded-xl p-3">
              <p className="text-[11px] text-[#9CA3AF]">{stage.label}</p>
              <p className="text-lg font-extrabold text-white tabular-nums mt-0.5">
                {(funnelStats.counts[stage.key] ?? 0).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
        {funnelStats.utmSources.length > 0 && (
          <div className="mt-4 pt-4 border-t border-white/8 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#9CA3AF] font-semibold">주요 UTM 유입:</span>
            {funnelStats.utmSources.map((u) => (
              <span
                key={u.label}
                className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[#CBD5E1] tabular-nums"
              >
                {u.label}: <strong className="text-[#F59E0B]">{u.count}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 전문가 검토 & 정책자금 & 인테리어 리드 목록 */}
      <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h3 className="font-bold text-[#F8FAFC] flex items-center gap-2">
            <PhoneCall size={18} className="text-[#F59E0B]" />
            전문가 계약 검토 · 정책자금 · 인테리어 상담 리드
          </h3>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#9CA3AF] tabular-nums">총 {allLeads.length}건</span>
            {allLeads.length > 0 && (
              <a
                href="/api/admin/export?type=leads"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24]"
              >
                <Download size={13} />
                CSV
              </a>
            )}
          </div>
        </div>
        {allLeads.length === 0 ? (
          <p className="text-sm text-[#717784] py-4 text-center">아직 접수된 상담 신청 리드가 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[#9CA3AF] bg-[#161820] border-b border-white/10">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg">구분 · 경로</th>
                  <th className="px-4 py-3">브랜드 / 점수</th>
                  <th className="px-4 py-3">신청자 연락처</th>
                  <th className="px-4 py-3">희망 지역 · 시기 · 예산</th>
                  <th className="px-4 py-3">동의 증적 / 메모</th>
                  <th className="px-4 py-3 rounded-r-lg">신청 일시</th>
                </tr>
              </thead>
              <tbody>
                {allLeads.slice(0, 30).map((lead) => {
                  const typeLabel =
                    lead.lead_type === 'legal_review'
                      ? '가맹거래사 검토'
                      : lead.lead_type === 'interior_quote'
                      ? '인테리어 비교견적'
                      : lead.lead_type === 'store_setup'
                      ? '오픈패키지(POS·세무)'
                      : '정책자금 진단'
                  const channelLabelMap: Record<string, string> = {
                    landing: '메인 조회',
                    brand: '브랜드 상세',
                    compare: '비교표',
                    area: '상권 밀집도',
                    grants: '지원금 공고',
                    tools: '무료 계산기',
                    report: '리포트',
                  }
                  const channelLabel = channelLabelMap[lead.source_channel ?? 'report'] ?? '리포트'
                  return (
                    <tr key={lead.id} className="border-b border-white/8 last:border-0">
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 whitespace-nowrap">
                            {typeLabel}
                          </span>
                          <span className="text-[10px] text-[#717784] pl-1">{channelLabel}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#F8FAFC] tabular-nums">
                        {lead.brand_name}{' '}
                        {lead.readiness_score > 0 && (
                          <span className="text-xs text-[#9CA3AF]">({lead.readiness_score}점)</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#D1D5DB] tabular-nums">
                        {lead.contact_name} · {lead.contact_phone}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#CBD5E1] tabular-nums">
                        {[
                          lead.target_region,
                          lead.open_timeline,
                          lead.own_capital_man ? `예산 ${lead.own_capital_man.toLocaleString()}만` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#9CA3AF] max-w-[210px] truncate">
                        {lead.consent_given_at ? (
                          <span className="text-emerald-400 font-semibold mr-1">[동의완료]</span>
                        ) : null}
                        {lead.note || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#717784] tabular-nums">
                        {new Date(lead.created_at).toLocaleString('ko-KR')}
                      </td>
                    </tr>
                  )
                })}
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
                {recentSessions.map((session) => (
                  <tr key={session.id} className="border-b border-white/8 last:border-0">
                    <td className="px-4 py-4 font-semibold text-[#F8FAFC]">
                      <div className="flex items-center gap-2">
                        <span>{session.brandName}</span>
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
                          {session.completion_pct}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[#D1D5DB] font-semibold tabular-nums">
                      {session.score !== null ? `${session.score}점` : '-'}
                    </td>
                  </tr>
                ))}
                {recentSessions.length === 0 && (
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
            인기 검증 브랜드 TOP 6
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
