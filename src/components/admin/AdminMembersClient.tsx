'use client'

import { useState, useMemo } from 'react'
import {
  Users,
  MailCheck,
  Wallet,
  PhoneCall,
  Search,
  Download,
  CheckCircle2,
  MapPin,
  Layers,
  BarChart3,
  ShieldCheck,
} from 'lucide-react'
import { formatKRW } from '@/types'
import { cn } from '@/lib/utils'
import type { AdminAnonStats, AdminMemberRecord, AdminStatRow } from '@/lib/admin-data'

type SegmentFilter =
  | 'all'
  | 'opt_in'
  | 'high_intent'
  | 'capital_50m'
  | 'loan_planned'
  | 'multi_brand'
  | 'has_phone'

interface Props {
  members: AdminMemberRecord[]
  capitalBuckets: Array<{ label: string; count: number }>
  leadCount: number
  topBrands: Array<{ name: string; count: number }>
  anonStats: AdminAnonStats
}

function AnonStatCard({
  title,
  rows,
  emptyText = '아직 수집된 항목이 없습니다.',
}: {
  title: string
  rows: AdminStatRow[]
  emptyText?: string
}) {
  return (
    <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-4 space-y-2.5">
      <h4 className="text-xs font-bold text-[#F59E0B]">{title}</h4>
      {rows.length > 0 ? (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-[#E2E8F0] truncate">{r.label}</span>
                <span className="text-[#CBD5E1] font-semibold shrink-0">
                  {r.count}명 ({r.sharePct}%)
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#F59E0B]/85"
                  style={{ width: `${Math.max(4, r.sharePct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[#717784]">{emptyText}</p>
      )}
    </div>
  )
}

export default function AdminMembersClient({
  members,
  capitalBuckets,
  leadCount,
  topBrands,
  anonStats,
}: Props) {
  const [segment, setSegment] = useState<SegmentFilter>('all')
  const [query, setQuery] = useState('')

  const counts = useMemo(() => {
    return {
      all: members.length,
      opt_in: members.filter((m) => m.marketingOptIn).length,
      high_intent: members.filter(
        (m) => m.storeStatusRaw === 'spot_secured' || m.openTimelineRaw === 'within_2m'
      ).length,
      capital_50m: members.filter((m) => m.ownCapitalWon >= 50_000_000).length,
      loan_planned: members.filter(
        (m) => Boolean(m.loanPlan) && !m.loanPlan.includes('100%')
      ).length,
      multi_brand: members.filter((m) => m.sessionCount >= 2).length,
      has_phone: members.filter((m) => Boolean(m.contactPhone)).length,
    }
  }, [members])

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase()
    return members.filter((m) => {
      if (segment === 'opt_in' && !m.marketingOptIn) return false
      if (
        segment === 'high_intent' &&
        m.storeStatusRaw !== 'spot_secured' &&
        m.openTimelineRaw !== 'within_2m'
      ) {
        return false
      }
      if (segment === 'capital_50m' && m.ownCapitalWon < 50_000_000) return false
      if (segment === 'loan_planned' && (!m.loanPlan || m.loanPlan.includes('100%'))) return false
      if (segment === 'multi_brand' && m.sessionCount < 2) return false
      if (segment === 'has_phone' && !m.contactPhone) return false

      if (!q) return true
      const haystack = [
        m.email,
        m.nickname,
        m.targetRegion,
        m.targetIndustry,
        m.storePyeongBand,
        m.storeStatus,
        m.contactPhone ?? '',
        ...m.brandNames,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [members, segment, query])

  const maxBucketCount = Math.max(1, ...capitalBuckets.map((b) => b.count))

  return (
    <div className="space-y-7">
      {/* 상단 헤더 & CSV 내보내기 */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-black tracking-wider text-[#F59E0B] uppercase block mb-1.5">
            USER &amp; FOUNDER CRM
          </span>
          <h2 className="text-2xl font-extrabold text-[#F8FAFC] tracking-tight">
            수집 회원 · 창업 조건 DB
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1 break-keep">
            카카오 로그인으로 수집된 이메일·닉네임과 설문·프로필에서 확보된 자기자본·희망지역·관심 브랜드·동의 현황을 통합 관리합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/api/admin/export?type=members_optin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs font-extrabold transition-colors"
          >
            <Download size={14} />
            수신동의자 CSV ({counts.opt_in}명)
          </a>
          <a
            href="/api/admin/export?type=members_all"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#161820] hover:bg-white/10 border border-white/15 text-[#F8FAFC] text-xs font-semibold transition-colors"
          >
            <Download size={14} />
            전체 회원 CSV
          </a>
          <a
            href="/api/admin/export?type=leads"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#161820] hover:bg-white/10 border border-white/15 text-[#CBD5E1] text-xs font-semibold transition-colors"
          >
            <Download size={14} />
            상담 리드 CSV ({leadCount}건)
          </a>
          <a
            href="/api/admin/export?type=anon_stats"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-colors"
          >
            <Download size={14} />
            익명 통계 CSV (B2B)
          </a>
        </div>
      </div>

      {/* 4대 세그먼트 요약 카드 (클릭 시 필터 전환) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            key: 'all' as const,
            label: '전체 가입 회원 (이메일)',
            value: `${counts.all}명`,
            sub: `카카오 연동 포함`,
            icon: Users,
          },
          {
            key: 'opt_in' as const,
            label: '혜택 알림 수신 동의',
            value: `${counts.opt_in}명`,
            sub: '합법적 이메일 마케팅 타겟',
            icon: MailCheck,
          },
          {
            key: 'capital_50m' as const,
            label: '자기자본 5천만+ 보유',
            value: `${counts.capital_50m}명`,
            sub: '실계약 가능 고의도 창업자',
            icon: Wallet,
          },
          {
            key: 'has_phone' as const,
            label: '휴대폰 번호 보유 리드',
            value: `${counts.has_phone}명`,
            sub: `총 상담 신청 ${leadCount}건`,
            icon: PhoneCall,
          },
        ].map((card) => {
          const Icon = card.icon
          const active = segment === card.key
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setSegment(card.key)}
              className={cn(
                'text-left bg-[#13151C] p-5 rounded-2xl border transition-all flex items-center gap-4 cursor-pointer',
                active
                  ? 'border-[#F59E0B] bg-[#171A24]'
                  : 'border-white/10 hover:border-white/25'
              )}
            >
              <div className="w-11 h-11 bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#9CA3AF] font-medium truncate">{card.label}</p>
                <p className="text-2xl font-extrabold text-[#F8FAFC] tabular-nums mt-0.5">
                  {card.value}
                </p>
                <p className="text-[11px] text-[#717784] mt-0.5 truncate">{card.sub}</p>
              </div>
            </button>
          )
        })}
      </div>

      {/* 자본금 분포 & 필터 검색바 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#13151C] rounded-2xl border border-white/10 p-5">
          <h3 className="text-sm font-bold text-white mb-3.5">회원별 보유 자기자본 분포</h3>
          <div className="space-y-2.5">
            {capitalBuckets.map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-[#CBD5E1]">{b.label}</span>
                  <span className="font-bold text-[#F59E0B]">{b.count}명</span>
                </div>
                <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F59E0B]"
                    style={{ width: `${Math.round((b.count / maxBucketCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#13151C] rounded-2xl border border-white/10 p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-white mb-3">타겟 세그먼트 필터 및 검색</h3>
            <div className="relative mb-3">
              <Search
                size={15}
                className="text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="이메일, 카카오 닉네임, 희망 지역, 관심 브랜드로 검색..."
                className="w-full bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `전체 (${counts.all})`],
                  ['opt_in', `수신동의 (${counts.opt_in})`],
                  ['high_intent', `점포확보·2개월내 (${counts.high_intent})`],
                  ['capital_50m', `자본 5천만+ (${counts.capital_50m})`],
                  ['loan_planned', `대출 예정 (${counts.loan_planned})`],
                  ['multi_brand', `2개+ 브랜드 비교 (${counts.multi_brand})`],
                  ['has_phone', `전화번호 보유 (${counts.has_phone})`],
                ] as Array<[SegmentFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSegment(key)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer',
                    segment === key
                      ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-white/25'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-[#8E95A2] leading-relaxed break-keep border-t border-white/8 pt-3">
            마케팅·제휴 이메일 발송 시에는 반드시 <strong className="text-[#F59E0B]">혜택 수신 동의(Y)</strong> 대상자 CSV만 사용하세요. 본사 영업 전달은 약관·방침상 금지되어 있습니다.
          </p>
        </div>
      </div>

      {/* 수집 회원 상세 DB 테이블 */}
      <div className="bg-[#13151C] rounded-2xl border border-white/10 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-[#F8FAFC] text-base">
            회원 상세 리스트
          </h3>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            검색 결과 {filteredMembers.length}명
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[780px]">
            <thead className="text-xs text-[#9CA3AF] bg-[#161820] border-b border-white/10">
              <tr>
                <th className="px-4 py-3 rounded-l-lg">회원 (닉네임 · 이메일)</th>
                <th className="px-4 py-3">관심 브랜드</th>
                <th className="px-4 py-3">자본 · 대출 조건</th>
                <th className="px-4 py-3">지역 · 업종 · 시기</th>
                <th className="px-4 py-3">동의 · 연락처</th>
                <th className="px-4 py-3 rounded-r-lg">가입일</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filteredMembers.map((m) => (
                <tr key={m.userId} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      {m.avatarUrl ? (
                        <img
                          src={m.avatarUrl}
                          alt={m.nickname}
                          className="w-8 h-8 rounded-full object-cover ring-1 ring-white/15 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] flex items-center justify-center text-xs font-bold shrink-0">
                          {m.nickname.charAt(0)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white text-xs sm:text-sm truncate max-w-[130px]">
                            {m.nickname}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-[#9CA3AF] uppercase">
                            {m.provider}
                          </span>
                        </div>
                        <p className="text-xs text-[#9CA3AF] truncate max-w-[210px]">
                          {m.email || '이메일 없음'}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    {m.brandNames.length > 0 ? (
                      <div className="space-y-1">
                        <div className="flex flex-wrap gap-1">
                          {m.brandNames.slice(0, 3).map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#0B0C10] border border-white/12 text-[#E2E8F0] max-w-[140px] truncate"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-[#717784] tabular-nums flex items-center gap-1">
                          <Layers size={11} className="text-[#F59E0B]" />
                          총 {m.sessionCount}건
                          {m.latestScore !== null ? ` · 최근 ${m.latestScore}점` : ''}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-[#717784]">브랜드 미등록</span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 tabular-nums">
                    {m.ownCapitalWon > 0 ? (
                      <p className="font-bold text-[#F59E0B] text-xs sm:text-sm">
                        {formatKRW(m.ownCapitalWon)}
                      </p>
                    ) : (
                      <p className="text-xs text-[#717784]">자본 미입력</p>
                    )}
                    {m.loanPlan && (
                      <p className="text-[11px] text-[#9CA3AF] mt-0.5">{m.loanPlan}</p>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-xs">
                    {m.targetRegion ||
                    m.targetIndustry ||
                    m.openTimeline ||
                    m.storePyeongBand ||
                    m.storeStatus ? (
                      <div className="space-y-0.5">
                        {m.targetRegion && (
                          <p className="text-[#E2E8F0] font-medium flex items-center gap-1">
                            <MapPin size={11} className="text-[#F59E0B] shrink-0" />
                            {m.targetRegion}
                          </p>
                        )}
                        {(m.targetIndustry || m.openTimeline) && (
                          <p className="text-[#9CA3AF]">
                            {[m.targetIndustry, m.openTimeline].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {(m.storePyeongBand || m.storeStatus) && (
                          <p className="text-[11px] text-[#FBBF24]">
                            {[m.storePyeongBand, m.storeStatus].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-[#717784]">미입력</span>
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="space-y-1">
                      {m.marketingOptIn ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <CheckCircle2 size={11} />
                          혜택 동의
                        </span>
                      ) : (
                        <span className="inline-block text-[11px] px-2 py-0.5 rounded-full bg-white/6 text-[#717784]">
                          미동의
                        </span>
                      )}
                      {m.contactPhone && (
                        <p className="text-xs font-bold text-[#F8FAFC] tabular-nums">
                          {m.contactPhone}
                        </p>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-xs text-[#717784] tabular-nums">
                    {new Date(m.createdAt).toLocaleDateString('ko-KR')}
                  </td>
                </tr>
              ))}
              {filteredMembers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#717784] text-sm">
                    조건에 일치하는 회원이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 비식별 익명 통계 리포트 (B2B 리서치 · 외부 제휴 제안용) */}
      <div className="bg-[#13151C] rounded-2xl border border-emerald-500/25 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wider text-emerald-400 uppercase mb-1">
              <ShieldCheck size={13} />
              ANONYMIZED B2B INSIGHTS
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <BarChart3 size={17} className="text-emerald-400" />
              비식별 익명 창업 통계 (외부 리서치 · 제휴 제안용)
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
              이름·이메일·전화번호 등 개인 식별 정보를 완전히 제외한 순수 집계 통계입니다. 금융·상권·인테리어 제휴 제안서나 시장 트렌드 자료로 활용할 수 있습니다.
            </p>
          </div>
          <a
            href="/api/admin/export?type=anon_stats"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-colors"
          >
            <Download size={14} />
            익명 통계 CSV 내려받기
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnonStatCard title="희망 지역 분포" rows={anonStats.regionDistribution} />
          <AnonStatCard title="관심 업종 분포" rows={anonStats.industryDistribution} />
          <AnonStatCard title="예상 매장 평수" rows={anonStats.pyeongDistribution} />
          <AnonStatCard title="점포 준비 상태" rows={anonStats.storeStatusDistribution} />
          <AnonStatCard title="예상 오픈 시기" rows={anonStats.timelineDistribution} />
          <AnonStatCard title="자금 · 대출 계획" rows={anonStats.loanDistribution} />
          <AnonStatCard
            title="인기 검증 브랜드 TOP"
            rows={topBrands.map((b) => ({
              label: b.name,
              count: b.count,
              sharePct: Math.round((b.count / Math.max(1, anonStats.totalSessions)) * 100),
            }))}
          />
          <AnonStatCard
            title="함께 비교한 브랜드 조합"
            rows={anonStats.compareCombinations}
            emptyText="2개 이상 브랜드를 검토한 회원이 늘어나면 자동 집계됩니다."
          />
        </div>
      </div>
    </div>
  )
}
