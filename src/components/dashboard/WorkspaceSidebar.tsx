import Link from 'next/link'
import {
  Scale,
  Landmark,
  MapPin,
  Calculator,
  FileCheck2,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  PlayCircle,
} from 'lucide-react'
import { searchBizinfoGrants, type BizGrantItem } from '@/lib/bizinfo-api'

interface NextResumeInfo {
  id: string
  brandName: string
  completionPct: number
  isCompleted: boolean
  criticalCount: number
}

interface WorkspaceSidebarProps {
  candidateBrands: string[]
  nextSession: NextResumeInfo | null
}

function formatGrantBadge(grant: BizGrantItem): { text: string; urgent: boolean } {
  if (grant.isAlwaysOpen || grant.dDay === null) {
    return { text: '상시접수', urgent: false }
  }
  if (grant.dDay === 0) return { text: '오늘마감', urgent: true }
  return { text: `D-${grant.dDay}`, urgent: grant.isDeadlineSoon }
}

export default async function WorkspaceSidebar({
  candidateBrands,
  nextSession,
}: WorkspaceSidebarProps) {
  let grants: BizGrantItem[] = []
  let totalMatched = 0
  try {
    const res = await searchBizinfoGrants({ category: 'founder', limit: 3 })
    grants = res.items.slice(0, 3)
    totalMatched = res.totalMatched
  } catch {
    grants = []
  }

  const compareHref =
    candidateBrands.length >= 2
      ? `/compare?brands=${encodeURIComponent(candidateBrands.slice(0, 4).join(','))}`
      : candidateBrands.length === 1
      ? `/compare?brands=${encodeURIComponent(candidateBrands[0])}&peers=1`
      : '/compare'

  const compareTitle =
    candidateBrands.length >= 2
      ? `후보 ${Math.min(candidateBrands.length, 4)}개 공정위 스펙 비교`
      : candidateBrands.length === 1
      ? `${candidateBrands[0]} 동종 경쟁사 비교`
      : '프랜차이즈 공정위 비교표'

  const compareSubtitle =
    candidateBrands.length >= 2
      ? `${candidateBrands.slice(0, 3).join(' · ')}${candidateBrands.length > 3 ? ' 외' : ''} 매출·폐점률·재무·법 위반 나란히 보기`
      : '공식 월평균 매출·폐점률·인테리어비·본사 재무 한눈에 대조'

  return (
    <div className="space-y-4 static lg:sticky lg:top-24">
      {/* 1. 실행 워크스페이스 액션 카드 */}
      <section className="bg-[#13151C] rounded-2xl p-5 border border-[#F59E0B]/30">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Scale size={16} />
          </div>
          <h2 className="font-bold text-white text-sm sm:text-base">{compareTitle}</h2>
        </div>
        <p className="text-xs text-[#9CA3AF] leading-relaxed mb-4 break-keep">
          {compareSubtitle}
        </p>

        <Link
          href={compareHref}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs font-extrabold transition-colors"
        >
          공정위 지표 나란히 비교하기
          <ArrowRight size={14} />
        </Link>

        {nextSession && (
          <Link
            href={
              nextSession.isCompleted
                ? `/session/${nextSession.id}/report`
                : `/session/${nextSession.id}`
            }
            className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-2.5 group"
          >
            <div className="min-w-0">
              <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1">
                {nextSession.criticalCount > 0 ? (
                  <>
                    <AlertTriangle size={11} className="text-rose-400 shrink-0" />
                    <span className="text-rose-300 font-semibold">
                      즉시 확인 위험 {nextSession.criticalCount}건
                    </span>
                  </>
                ) : (
                  <>
                    <PlayCircle size={11} className="text-[#F59E0B] shrink-0" />
                    <span>이어서 점검 추천</span>
                  </>
                )}
              </p>
              <p className="text-xs font-bold text-white group-hover:text-[#F59E0B] truncate transition-colors mt-0.5">
                {nextSession.brandName} ({nextSession.completionPct}%)
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#F59E0B] shrink-0 group-hover:translate-x-0.5 transition-transform">
              열기 →
            </span>
          </Link>
        )}
      </section>

      {/* 2. 지금 신청 가능한 소상공인 지원금 · 정책자금 TOP 3 */}
      <section className="bg-[#13151C] rounded-2xl p-5 border border-white/10">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/12 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Landmark size={16} />
            </div>
            <h2 className="font-bold text-white text-sm sm:text-base">신청 가능 지원금</h2>
          </div>
          {totalMatched > 0 && (
            <span className="text-[11px] font-semibold text-[#F59E0B] tabular-nums">
              총 {totalMatched}건
            </span>
          )}
        </div>
        <p className="text-xs text-[#9CA3AF] mb-4 leading-relaxed break-keep">
          기업마당 기준 예비창업·소상공인 맞춤 공고입니다.
        </p>

        {grants.length === 0 ? (
          <div className="text-xs text-[#9CA3AF] py-4 text-center bg-white/5 rounded-xl">
            현재 지원사업 공고를 불러올 수 없습니다.
          </div>
        ) : (
          <div className="space-y-2.5">
            {grants.map((g) => {
              const badge = formatGrantBadge(g)
              return (
                <a
                  key={g.id}
                  href={g.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block p-3 rounded-xl bg-[#0B0C10] border border-white/8 hover:border-[#F59E0B]/45 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-semibold text-[#8E95A2] truncate">
                      {g.orgName}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                        badge.urgent
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          : 'bg-[#F59E0B]/12 text-[#F59E0B] border border-[#F59E0B]/25'
                      }`}
                    >
                      {badge.text}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#E5E7EB] group-hover:text-[#F59E0B] leading-snug line-clamp-2 break-keep transition-colors">
                    {g.title}
                  </p>
                </a>
              )
            })}
          </div>
        )}

        <Link
          href="/grants"
          className="mt-3.5 flex items-center justify-center gap-1.5 w-full py-2.5 min-h-[40px] bg-white/6 border border-white/10 text-xs font-semibold text-[#CBD5E1] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
        >
          지역·조건별 지원금 더 보기
          <ArrowRight size={13} />
        </Link>
      </section>

      {/* 3. 점포 계약 전 실전 도구 3종 */}
      <section className="bg-[#13151C] rounded-2xl p-5 border border-white/10">
        <h2 className="font-bold text-white text-sm mb-3">점포·계약 실전 도구</h2>
        <div className="space-y-2">
          <Link
            href="/area"
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0B0C10] border border-white/8 hover:border-[#F59E0B]/45 transition-colors group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <MapPin size={15} className="text-[#F59E0B] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white group-hover:text-[#F59E0B] transition-colors">
                  동네 상권 밀집도 조회
                </p>
                <p className="text-[11px] text-[#8E95A2] truncate">
                  입점 후보 동 경쟁 점포·프랜차이즈 확인
                </p>
              </div>
            </div>
            <ArrowRight size={13} className="text-[#717784] group-hover:text-[#F59E0B] shrink-0" />
          </Link>

          <Link
            href="/tools"
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0B0C10] border border-white/8 hover:border-[#F59E0B]/45 transition-colors group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Calculator size={15} className="text-[#F59E0B] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white group-hover:text-[#F59E0B] transition-colors">
                  실수익 · 창업비 · 배달 계산기
                </p>
                <p className="text-[11px] text-[#8E95A2] truncate">
                  별도공사·수수료 뺀 실제 순수익 계산
                </p>
              </div>
            </div>
            <ArrowRight size={13} className="text-[#717784] group-hover:text-[#F59E0B] shrink-0" />
          </Link>

          <Link
            href="/resources"
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0B0C10] border border-white/8 hover:border-[#F59E0B]/45 transition-colors group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileCheck2 size={15} className="text-[#F59E0B] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white group-hover:text-[#F59E0B] transition-colors">
                  계약 직전 외부 확인처
                </p>
                <p className="text-[11px] text-[#8E95A2] truncate">
                  등기부등본 · 건축물대장 · 사업자상태
                </p>
              </div>
            </div>
            <ExternalLink size={13} className="text-[#717784] group-hover:text-[#F59E0B] shrink-0" />
          </Link>
        </div>
      </section>
    </div>
  )
}
