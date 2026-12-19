import type { Metadata } from 'next'
import { Suspense } from 'react'

export const metadata: Metadata = {
  title: '내 가맹검증 | 가맹검증',
  robots: { index: false, follow: false },
}
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { ArrowRight, FileText, ShieldCheck, Layers } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import DashboardSessionList, { type DashboardSessionItem } from '@/components/dashboard/DashboardSessionList'
import { cn } from '@/lib/utils'
import type { BrandSession, Brand, DocumentExtraction, QuestionAnswer, ReportData } from '@/types'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { computeUnifiedSessionSummary, type UnifiedSessionSummary } from '@/lib/session-readiness'
import type { FtcBrandSummary } from '@/lib/ftc-api'
import { isAdminUser } from '@/lib/security'
import { extractAccountDisplayName } from '@/lib/server-personalization'
import { getPublishedPromoEndDate, PROMO_INFO } from '@/lib/operator-info'
import WorkspaceSidebar from '@/components/dashboard/WorkspaceSidebar'
import {
  buildPersonalizedMatchContext,
  isFounderProfileComplete,
  type UserPreferencesShape,
} from '@/lib/user-matching'

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const userId = user.id

  const [{ data: sessions, error }, { data: profile }, allQuestions] = await Promise.all([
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
    getCachedActiveQuestions(),
  ])

  if (error) {
    console.error('Supabase query error:', error)
  }

  const typedSessions = (sessions ?? []) as (BrandSession & {
    brand: Brand
    reports: { report_data: ReportData }[] | { report_data: ReportData } | null
  })[]

  const sessionIds = typedSessions.map((s) => s.id)
  const [{ data: allAnswers }, { data: allDocs }] =
    sessionIds.length > 0
      ? await Promise.all([
          supabase.from('question_answers').select('*').in('session_id', sessionIds),
          supabase
            .from('documents')
            .select('session_id, document_extractions(*)')
            .in('session_id', sessionIds)
            .eq('parse_status', 'done'),
        ])
      : [{ data: [] }, { data: [] }]

  const answersBySession = new Map<string, QuestionAnswer[]>()
  for (const row of (allAnswers ?? []) as QuestionAnswer[]) {
    const arr = answersBySession.get(row.session_id) ?? []
    arr.push(row)
    answersBySession.set(row.session_id, arr)
  }

  const docsBySession = new Map<string, DocumentExtraction[]>()
  for (const doc of (allDocs ?? []) as {
    session_id: string
    document_extractions?: DocumentExtraction[]
  }[]) {
    const exts = (doc.document_extractions ?? []).filter(
      (ext) => ext.confidence !== 'not_found' && Boolean(ext.extracted_value?.trim())
    )
    if (exts.length > 0) {
      const arr = docsBySession.get(doc.session_id) ?? []
      arr.push(...exts)
      docsBySession.set(doc.session_id, arr)
    }
  }

  const summaryBySession = new Map<string, UnifiedSessionSummary>()
  for (const s of typedSessions) {
    const rd = Array.isArray(s.reports) ? s.reports[0]?.report_data : s.reports?.report_data
    summaryBySession.set(
      s.id,
      computeUnifiedSessionSummary({
        sessionId: s.id,
        brand: s.brand,
        questions: allQuestions,
        answers: answersBySession.get(s.id) ?? [],
        extractions: docsBySession.get(s.id) ?? [],
        ftcSummary: (rd?.ftc_summary as unknown as FtcBrandSummary | undefined) ?? null,
      })
    )
  }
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
  const nextSessionSummary = sessionForAction ? summaryBySession.get(sessionForAction.id) : undefined
  const nextSessionFlags = nextSessionSummary?.riskOutput.flags ?? []
  const nextSessionInfo = sessionForAction
    ? {
        id: sessionForAction.id,
        brandName: sessionForAction.brand.brand_name,
        completionPct: nextSessionSummary?.overallProgressPct ?? sessionForAction.completion_pct,
        isCompleted: sessionForAction.status === 'completed',
        criticalCount: nextSessionFlags.filter((f) => f.severity === 'critical').length,
      }
    : null

  const sessionItems: DashboardSessionItem[] = typedSessions.map((s) => {
    const unified = summaryBySession.get(s.id)
    const rd = Array.isArray(s.reports) ? s.reports[0]?.report_data : s.reports?.report_data
    return {
      id: s.id,
      brandName: s.brand.brand_name,
      hqName: s.brand.hq_name,
      isCompleted: s.status === 'completed',
      isPremium: Boolean(s.is_premium),
      completionPct: unified?.overallProgressPct ?? s.completion_pct,
      score: unified?.readinessScore ?? rd?.risk_result?.readiness_score,
      updatedAt: s.updated_at,
    }
  })

  const isAdmin = isAdminUser(user.email)
  const profileComplete = isAdmin || isFounderProfileComplete(rawPrefs)
  const avatarUrl = (user.user_metadata?.avatar_url || user.user_metadata?.picture || null) as string | null
  const displayName = extractAccountDisplayName(user)
  const promoEndDate = getPublishedPromoEndDate()

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white pb-20 md:pb-0">
      <DashboardHeader
        sessionCount={typedSessions.length}
        isPremium={typedSessions.some((s) => s.is_premium)}
        initialLoggedIn
        initialAvatarUrl={avatarUrl}
        initialDisplayName={displayName}
      />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-10">
        {/* 상단 요약 헤더 */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-5 sm:mb-8">
          <div>
            <p className="text-[11px] sm:text-xs font-bold text-[#F59E0B] mb-1">WORKSPACE</p>
            <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
              내 가맹검증
            </h1>
            <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
              검토 중인 브랜드의 진행 상태와 계약 준비도 점수를 한눈에 확인하세요.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {profileComplete ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-300">
                  기간 한정 무료 해금 중 · 최대 {PROMO_INFO.maxFreeBrands}개 브랜드 · AI 스캔 일{' '}
                  {PROMO_INFO.dailyAiScanLimit}회{promoEndDate ? ` (${promoEndDate})` : ''}
                </span>
              ) : (
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#FBBF24] hover:bg-[#F59E0B]/25 transition-colors"
                >
                  창업 조건 10초 입력 시 계약 검증·AI 스캔 무료 해금 →
                </Link>
              )}
            </div>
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
                {/* 2개 이상 브랜드 검토 시: 모바일 카드 비교 / PC 비교 매트릭스 */}
                {typedSessions.length >= 2 ? (
                  <section className="bg-[#13151C] rounded-2xl border border-[#F59E0B]/30 p-4 sm:p-6 mb-4 sm:mb-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
                      <div className="flex items-center gap-2">
                        <Layers size={16} className="text-[#F59E0B]" />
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
                          + 비교 브랜드 추가
                        </Link>
                      </div>
                    </div>

                    {/* 모바일 전용: 글자 깨짐 없는 2열 요약 카드 비교 */}
                    <div className="grid grid-cols-2 gap-2.5 md:hidden">
                      {typedSessions.slice(0, 4).map((s) => {
                        const unified = summaryBySession.get(s.id)
                        const sc = unified?.readinessScore
                        const pct = unified?.overallProgressPct ?? s.completion_pct
                        const flags = unified?.riskOutput.flags ?? []
                        const crit = flags.filter((f) => f.severity === 'critical').length
                        return (
                          <Link
                            key={s.id}
                            href={s.status === 'completed' ? `/session/${s.id}/report` : `/session/${s.id}`}
                            className="rounded-xl bg-[#0B0C10] border border-white/10 p-3 space-y-1.5 hover:border-[#F59E0B]/50 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-white truncate">
                                {s.brand.brand_name}
                              </span>
                              {s.is_premium && (
                                <span className="text-[9px] bg-[#F59E0B]/20 text-[#F59E0B] px-1 py-0.5 rounded font-extrabold shrink-0">
                                  PRO
                                </span>
                              )}
                            </div>
                            <p className="text-base font-extrabold text-[#F59E0B] tabular-nums">
                              {sc !== undefined ? `${sc}점` : `${pct}% 진행`}
                            </p>
                            <p
                              className={cn(
                                'text-[11px] font-semibold tabular-nums',
                                crit > 0 ? 'text-rose-400' : 'text-[#9CA3AF]'
                              )}
                            >
                              {crit > 0 ? `즉시 위험 ${crit}건 · ${pct}%` : `진행률 ${pct}%`}
                            </p>
                          </Link>
                        )
                      })}
                    </div>

                    {/* 데스크톱 전용: 4열 상세 비교 표 */}
                    <div className="hidden md:block overflow-x-auto -mx-2 px-2">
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
                              const unified = summaryBySession.get(s.id)
                              const sc = unified?.readinessScore
                              return (
                                <td key={s.id} className="py-2.5 px-2.5 font-extrabold text-[#F59E0B]">
                                  {sc !== undefined ? `${sc}점` : `${unified?.overallProgressPct ?? s.completion_pct}% 진행`}
                                </td>
                              )
                            })}
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-3 text-[#9CA3AF]">정보 확인도</td>
                            {typedSessions.slice(0, 4).map((s) => {
                              const unified = summaryBySession.get(s.id)
                              const sc = unified?.riskOutput.result.info_check_score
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
                              const unified = summaryBySession.get(s.id)
                              const sc = unified?.riskOutput.result.contract_check_score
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
                              const unified = summaryBySession.get(s.id)
                              const flags = unified?.riskOutput.flags ?? []
                              const crit = flags.filter((f) => f.severity === 'critical').length
                              return (
                                <td
                                  key={s.id}
                                  className={cn(
                                    'py-2.5 px-2.5 font-bold',
                                    crit > 0 ? 'text-rose-400' : 'text-emerald-400'
                                  )}
                                >
                                  {unified ? `${crit}건` : '-'}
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

                <DashboardSessionList items={sessionItems} />
              </div>
            )}
          </div>

          {/* 오른쪽 실행 · 지원금 · 실전 도구 사이드바 */}
          <aside className="w-full lg:w-[320px] shrink-0">
            <Suspense
              fallback={
                <div className="bg-[#13151C] rounded-2xl p-6 border border-white/10 space-y-4 animate-pulse skeleton-delayed">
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
                key={`${matchContext.grantRegion}:${matchContext.grantCategory}:${matchContext.industryLabel}`}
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
