import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { ArrowRight, Clock, FileText, ShieldCheck, Compass } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import { cn } from '@/lib/utils'
import type { BrandSession, Brand, ReportData, ScoreLevel } from '@/types'
import { getScoreLevel, SCORE_LEVEL_CONFIG } from '@/types'
import InsightSidebar from '@/components/dashboard/InsightSidebar'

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

  const { data: sessions, error } = await supabase
    .from('brand_sessions')
    .select('*, brand:brands(*), reports(report_data)')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })

  if (error) {
    console.error('Supabase query error:', error)
  }

  const typedSessions = (sessions ?? []) as (BrandSession & {
    brand: Brand
    reports: { report_data: ReportData }[] | { report_data: ReportData } | null
  })[]

  const completedCount = typedSessions.filter((s) => s.status === 'completed').length
  const inProgressCount = typedSessions.length - completedCount

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
  const userEmail = user.email?.toLowerCase() || ''
  const isAdmin = adminEmails.includes(userEmail)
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

            {/* 실사 자료실 배너 */}
            <Link
              href="/resources"
              className="mt-5 block bg-[#13151C] rounded-2xl border border-white/10 p-5 sm:p-6 hover:border-[#F59E0B]/50 transition-all group"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 bg-[#F59E0B]/12 rounded-xl flex items-center justify-center text-[#F59E0B] shrink-0">
                    <Compass size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-sm sm:text-base group-hover:text-[#F59E0B] transition-colors">
                      필수 실사 사이트 모음
                    </h3>
                    <p className="text-xs sm:text-sm text-[#9CA3AF] mt-0.5 break-keep">
                      공정위 정보공개서, 상권정보, 등기부등본, 건축물대장 바로가기
                    </p>
                  </div>
                </div>
                <ArrowRight
                  size={18}
                  className="text-[#717784] group-hover:text-[#F59E0B] group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </div>
            </Link>
          </div>

          {/* 오른쪽 인사이트 사이드바 */}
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
              <InsightSidebar />
            </Suspense>
          </aside>
        </div>
      </main>
    </div>
  )
}
