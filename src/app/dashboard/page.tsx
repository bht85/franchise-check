import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { ArrowRight, Clock, FileText, ShieldCheck, Layers } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import { cn } from '@/lib/utils'
import type { BrandSession, Brand, ReportData, ScoreLevel } from '@/types'
import { getScoreLevel, SCORE_LEVEL_CONFIG } from '@/types'
import { isAdminUser } from '@/lib/security'
import WorkspaceSidebar from '@/components/dashboard/WorkspaceSidebar'
import { buildPersonalizedMatchContext, type UserPreferencesShape } from '@/lib/user-matching'

const SCORE_TONE: Record<ScoreLevel, { box: string; badge: string; label: string }> = {
  good: {
    box: 'bg-emerald-500/10 border-emerald-500/25',
    badge: 'bg-emerald-500/20 text-emerald-300',
    label: 'text-emerald-300',
  },
  needs_check: {
    box: 'bg-amber-500/10 border-amber-500/25',
    badge: 'bg-amber-500/20 text-[#FBBF24]',
    label: 'text-[#F59E0B]',
  },
  caution: {
    box: 'bg-orange-500/10 border-orange-500/25',
    badge: 'bg-orange-500/20 text-orange-300',
    label: 'text-orange-300',
  },
  very_high_risk: {
    box: 'bg-rose-500/10 border-rose-500/25',
    badge: 'bg-rose-500/20 text-rose-300',
    label: 'text-rose-300',
  },
}

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const userId = user.id

  const [{ data: sessions, error }, { data: profile }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*), reports(report_data)')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('user_profiles')
      .select('preferences')
      .eq('user_id', userId)
      .maybeSingle(),
  ])

  if (error) {
    console.error('Supabase query error:', error)
  }

  const typedSessions = (sessions ?? []) as (BrandSession & {
    brand: Brand
    reports: { report_data: ReportData }[] | { report_data: ReportData } | null
  })[]
  const rawPrefs = (profile?.preferences as UserPreferencesShape | null) ?? {}
  const sessionLocationFallback =
    typedSessions.map((s) => s.brand?.expected_location).find((loc) => Boolean(loc?.trim())) ?? ''
  const mergedPrefs: UserPreferencesShape = {
    ...rawPrefs,
    target_region: rawPrefs.target_region || sessionLocationFallback,
  }
  const brandIndustryHints = typedSessions
    .flatMap((s) => {
      const rd = Array.isArray(s.reports) ? s.reports[0]?.report_data : s.reports?.report_data
      return [
        rd?.ftc_summary?.categoryMedium,
        rd?.ftc_summary?.categoryLarge,
        s.brand?.brand_name,
      ]
    })
    .filter((c): c is string => Boolean(c))
  const matchContext = buildPersonalizedMatchContext(mergedPrefs, brandIndustryHints)

  const completedCount = typedSessions.filter((s) => s.status === 'completed').length
  const inProgressCount = typedSessions.length - completedCount
  const candidateBrands = Array.from(
    new Set(typedSessions.map((s) => s.brand?.brand_name).filter((n): n is string => Boolean(n)))
  ).slice(0, 4)

  const sessionForAction =
    typedSessions.find((s) => s.status !== 'completed') ?? typedSessions[0] ?? null
  const nextSessionReport = sessionForAction
    ? Array.isArray(sessionForAction.reports)
      ? sessionForAction.reports[0]?.report_data
      : sessionForAction.reports?.report_data
    : undefined
  const nextSessionFlags = nextSessionReport?.flags ?? nextSessionReport?.top_issues ?? []
  const nextSessionInfo = sessionForAction
    ? {
        id: sessionForAction.id,
        brandName: sessionForAction.brand.brand_name,
        completionPct: sessionForAction.completion_pct,
        isCompleted: sessionForAction.status === 'completed',
        criticalCount: nextSessionFlags.filter((f) => f.severity === 'critical').length,
      }
    : null

  const isAdmin = isAdminUser(user.email)
  const avatarUrl = (user.user_metadata?.avatar_url || user.user_metadata?.picture || null) as string | null

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white">
      <DashboardHeader
        sessionCount={typedSessions.length}
        isPremium={typedSessions.some((s) => s.is_premium)}
        initialLoggedIn
        initialAvatarUrl={avatarUrl}
      />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* 상단 요약 헤더 */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold text-[#F59E0B] mb-1">WORKSPACE</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              내 가맹검증
            </h1>
            <p className="text-sm text-[#9CA3AF] mt-1">
              검토 중인 브랜드의 진행 상태와 계약 준비도 점수를 한눈에 확인하세요.
            </p>
          </div>
          {typedSessions.length > 0 && (
            <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
              <div className="bg-[#13151C] border border-white/10 rounded-xl px-3.5 py-2 flex items-center gap-2">
                <span className="text-[#9CA3AF]">진행 중</span>
                <span className="text-white text-sm font-bold">{inProgressCount}</span>
              </div>
              <div className="bg-[#13151C] border border-white/10 rounded-xl px-3.5 py-2 flex items-center gap-2">
                <span className="text-[#9CA3AF]">완료</span>
                <span className="text-[#F59E0B] text-sm font-bold">{completedCount}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-7 items-start">
          {/* 왼쪽 메인 목록 */}
          <div className="flex-1 min-w-0 w-full">
            {isAdmin && (
              <Link
                href="/admin"
                className="mb-5 bg-[#161822] border border-[#F59E0B]/30 text-white rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 hover:border-[#F59E0B]/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 bg-[#F59E0B]/15 text-[#F59E0B] rounded-xl flex items-center justify-center shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-bold text-sm">관리자 대시보드</h2>
                    <p className="text-[#9CA3AF] text-xs mt-0.5 truncate">
                      전체 사용자 세션과 시스템 현황을 확인합니다.
                    </p>
                  </div>
                </div>
                <ArrowRight size={18} className="text-[#F59E0B] shrink-0" />
              </Link>
            )}

            {typedSessions.length === 0 ? (
              <div className="bg-[#13151C] rounded-2xl border border-white/10 p-8 sm:p-14 text-center">
                <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-5 text-[#F59E0B]">
                  <FileText size={26} />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white mb-2">
                  아직 검증한 브랜드가 없습니다
                </h2>
                <p className="text-sm text-[#9CA3AF] mb-7 max-w-sm mx-auto break-keep">
                  상담 중인 프랜차이즈 이름과 본사 정보만 입력하면 3분 빠른 진단부터 시작할 수 있습니다.
                </p>
                <Link
                  href="/session/new"
                  className="inline-flex items-center gap-2 bg-[#F59E0B] text-[#0B0C10] font-bold px-6 py-3.5 rounded-xl hover:bg-[#FBBF24] transition-all active:scale-[0.98]"
                >
                  첫 번째 검증 시작하기
                  <ArrowRight size={17} />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 2개 이상 브랜드 검토 시: 나란히 비교 매트릭스 */}
                {typedSessions.length >= 2 ? (
                  <section className="bg-[#13151C] rounded-2xl border border-[#F59E0B]/30 p-5 sm:p-6 mb-5">
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-2">
                        <Layers size={17} className="text-[#F59E0B]" />
                        <h2 className="text-sm sm:text-base font-bold text-white">
                          후보 브랜드 핵심 지표 비교
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {candidateBrands.length >= 2 && (
                          <Link
                            href={`/compare?brands=${encodeURIComponent(candidateBrands.join(','))}`}
                            className="text-xs font-semibold text-[#CBD5E1] hover:text-[#F59E0B] transition-colors"
                          >
                            공정위 수치 비교 →
                          </Link>
                        )}
                        <Link
                          href="/session/new"
                          className="text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24]"
                        >
                          + 비교 브랜드 무료 추가
                        </Link>
                      </div>
                    </div>
                    <div className="overflow-x-auto -mx-2 px-2">
                      <table className="w-full text-xs sm:text-sm text-left min-w-[440px]">
                        <thead>
                          <tr className="border-b border-white/10 text-[#9CA3AF]">
                            <th className="py-2.5 pr-3 font-medium">비교 항목</th>
                            {typedSessions.slice(0, 4).map((s) => (
                              <th key={s.id} className="py-2.5 px-2.5 font-bold text-white">
                                <Link
                                  href={
                                    s.status === 'completed'
                                      ? `/session/${s.id}/report`
                                      : `/session/${s.id}`
                                  }
                                  className="hover:text-[#F59E0B] transition-colors inline-flex items-center gap-1"
                                >
                                  <span className="truncate max-w-[96px]">{s.brand.brand_name}</span>
                                  {s.is_premium && (
                                    <span className="text-[9px] bg-[#F59E0B]/20 text-[#F59E0B] px-1 py-0.5 rounded font-extrabold">
                                      PRO
                                    </span>
                                  )}
                                </Link>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/8 tabular-nums">
                          <tr>
                            <td className="py-2.5 pr-3 text-[#9CA3AF]">계약 준비도</td>
                            {typedSessions.slice(0, 4).map((s) => {
                              const rd = Array.isArray(s.reports)
                                ? s.reports[0]?.report_data
                                : s.reports?.report_data
                              const sc = rd?.risk_result?.readiness_score
                              return (
                                <td key={s.id} className="py-2.5 px-2.5 font-extrabold text-[#F59E0B]">
                                  {sc !== undefined ? `${sc}점` : `${s.completion_pct}% 진행`}
                                </td>
                              )
                            })}
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-3 text-[#9CA3AF]">정보 확인도</td>
                            {typedSessions.slice(0, 4).map((s) => {
                              const rd = Array.isArray(s.reports)
                                ? s.reports[0]?.report_data
                                : s.reports?.report_data
                              const sc = rd?.risk_result?.info_check_score
                              return (
                                <td key={s.id} className="py-2.5 px-2.5 font-semibold text-[#F8FAFC]">
                                  {sc !== undefined ? `${sc}점` : '-'}
                                </td>
                              )
                            })}
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-3 text-[#9CA3AF]">계약조건 확인</td>
                            {typedSessions.slice(0, 4).map((s) => {
                              const rd = Array.isArray(s.reports)
                                ? s.reports[0]?.report_data
                                : s.reports?.report_data
                              const sc = rd?.risk_result?.contract_check_score
                              return (
                                <td key={s.id} className="py-2.5 px-2.5 font-semibold text-[#F8FAFC]">
                                  {sc !== undefined ? `${sc}점` : '-'}
                                </td>
                              )
                            })}
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-3 text-[#9CA3AF]">즉시 확인 위험</td>
                            {typedSessions.slice(0, 4).map((s) => {
                              const rd = Array.isArray(s.reports)
                                ? s.reports[0]?.report_data
                                : s.reports?.report_data
                              const flags = rd?.flags ?? rd?.top_issues ?? []
                              const crit = flags.filter((f) => f.severity === 'critical').length
                              return (
                                <td
                                  key={s.id}
                                  className={cn(
                                    'py-2.5 px-2.5 font-bold',
                                    crit > 0 ? 'text-rose-400' : 'text-emerald-400'
                                  )}
                                >
                                  {rd ? `${crit}건` : '-'}
                                </td>
                              )
                            })}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : (
                  <div className="bg-[#161820] rounded-2xl border border-white/10 p-4 sm:p-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Layers size={18} className="text-[#F59E0B] shrink-0" />
                      <p className="text-xs sm:text-sm text-[#CBD5E1] break-keep">
                        비교 중인 다른 브랜드도 등록하면 이곳에 <strong className="text-white">브랜드별 나란히 비교 표</strong>가 생성됩니다.
                      </p>
                    </div>
                    <Link
                      href="/session/new"
                      className="text-xs font-bold text-[#F59E0B] hover:text-[#FBBF24] shrink-0"
                    >
                      + 브랜드 추가 →
                    </Link>
                  </div>
                )}

                {typedSessions.map((session, index) => {
                  const reportData = Array.isArray(session.reports)
                    ? session.reports[0]?.report_data
                    : session.reports?.report_data

                  const score = reportData?.risk_result?.readiness_score
                  const level = score !== undefined ? getScoreLevel(score) : null
                  const scoreCfg = level ? SCORE_LEVEL_CONFIG[level] : null
                  const tone = level ? SCORE_TONE[level] : null
                  const isCompleted = session.status === 'completed'

                  return (
                    <Link
                      key={session.id}
                      href={isCompleted ? `/session/${session.id}/report` : `/session/${session.id}`}
                      className="block bg-[#13151C] rounded-2xl border border-white/10 p-5 sm:p-6 hover:border-[#F59E0B]/50 transition-all group"
                    >
                      <div className="flex justify-between items-start gap-3 mb-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-black text-[#F59E0B] tabular-nums">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <h3 className="text-lg sm:text-xl font-bold text-white group-hover:text-[#F59E0B] transition-colors truncate">
                              {session.brand.brand_name}
                            </h3>
                          </div>
                          <p className="text-sm text-[#9CA3AF] mt-0.5 truncate pl-7">
                            {session.brand.hq_name}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'text-xs font-semibold px-3 py-1 rounded-full border shrink-0',
                            isCompleted
                              ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                              : 'bg-white/6 text-[#CBD5E1] border-white/12'
                          )}
                        >
                          {isCompleted ? '완료됨' : '진행 중'}
                        </span>
                      </div>

                      {!isCompleted && (
                        <div className="mb-4">
                          <div className="flex justify-between text-xs font-medium text-[#9CA3AF] mb-2">
                            <span>점검 진행률</span>
                            <span className="tabular-nums font-bold text-white">
                              {session.completion_pct}%
                            </span>
                          </div>
                          <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#F59E0B] h-1.5 rounded-full transition-all duration-500"
                              style={{ width: `${session.completion_pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {score !== undefined && scoreCfg && tone && (
                        <div
                          className={cn(
                            'mb-4 p-4 rounded-xl border flex items-center justify-between gap-3',
                            tone.box
                          )}
                        >
                          <div>
                            <span className={cn('text-xs font-semibold block mb-1', tone.label)}>
                              {isCompleted ? '최종 검증 점수' : '중간 점검 점수'}
                            </span>
                            <span className="text-2xl font-extrabold text-white leading-none tabular-nums">
                              {score}
                              <span className="text-sm font-medium text-[#9CA3AF] ml-0.5">점</span>
                            </span>
                          </div>
                          <span
                            className={cn(
                              'text-xs sm:text-sm font-semibold px-3 py-1 rounded-full shrink-0',
                              tone.badge
                            )}
                          >
                            {scoreCfg.label}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t border-white/8">
                        <div className="flex items-center gap-1.5 text-xs text-[#717784] tabular-nums">
                          <Clock size={13} />
                          {new Date(session.updated_at).toLocaleDateString('ko-KR')}
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#CBD5E1] group-hover:text-[#F59E0B] transition-colors">
                          {isCompleted ? '리포트 보기' : '이어서 점검하기'}
                          <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* 오른쪽 실행 · 지원금 · 실전 도구 사이드바 */}
          <aside className="w-full lg:w-[320px] shrink-0">
            <Suspense
              fallback={
                <div className="bg-[#13151C] rounded-2xl p-6 border border-white/10 space-y-4 animate-pulse">
                  <div className="h-5 w-36 bg-white/10 rounded" />
                  <div className="h-3 w-52 bg-white/5 rounded" />
                  <div className="space-y-3 pt-2">
                    <div className="h-12 bg-white/5 rounded-xl" />
                    <div className="h-12 bg-white/5 rounded-xl" />
                    <div className="h-12 bg-white/5 rounded-xl" />
                  </div>
                </div>
              }
            >
              <WorkspaceSidebar
                candidateBrands={candidateBrands}
                nextSession={nextSessionInfo}
                matchContext={matchContext}
              />
            </Suspense>
          </aside>
        </div>
      </main>
    </div>
  )
}
