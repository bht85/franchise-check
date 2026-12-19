import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: '내 창업 조건 · 프로필 설정 | 가맹검증',
  robots: { index: false, follow: false },
}
import Link from 'next/link'
import { Sparkles, ArrowRight } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { isFounderProfileComplete } from '@/lib/user-matching'
import DashboardHeader from '@/components/layout/DashboardHeader'
import { extractAccountDisplayName } from '@/lib/server-personalization'
import ProfileClient from '@/components/profile/ProfileClient'
import { getPublishedPromoEndDate, PROMO_INFO } from '@/lib/operator-info'

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('preferences')
    .eq('user_id', user.id)
    .single()

  const { data: sessions } = await supabase
    .from('brand_sessions')
    .select('id, is_premium')
    .eq('user_id', user.id)

  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const isAdmin = isAdminUser(user.email)
  const profileComplete = isFounderProfileComplete(prefs)

  const sessionCount = sessions?.length || 0
  const usedAiScanBrands = sessions?.filter((s) => s.is_premium).length || 0
  const isPremium = isAdmin || profileComplete || usedAiScanBrands > 0

  const isKakao =
    user.app_metadata?.provider === 'kakao' ||
    user.identities?.some((id) => id.provider === 'kakao')
  const name = extractAccountDisplayName(user) ?? '카카오 사용자'
  const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] pb-20 md:pb-0">
      <DashboardHeader
        sessionCount={sessionCount}
        isPremium={isPremium}
        initialLoggedIn
        initialAvatarUrl={avatarUrl ?? null}
        initialDisplayName={name}
      />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-sm font-black tracking-wider text-[#F59E0B] tabular-nums">
              MY PROFILE
            </span>
            <span className="text-xs text-[#717784]">계정 및 창업 기준</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F8FAFC] tracking-tight break-keep">
            내 <span className="text-[#F59E0B]">계정 및 검증권</span> 관리
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1.5 break-keep">
            계정 정보, 보유 검증권, 기본 창업 조건을 관리합니다.
          </p>
        </div>

        {/* 계정 프로필 & 보유 검증권 */}
        <div className="bg-[#13151C] p-6 sm:p-7 rounded-2xl border border-white/10 mb-8">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-white/10">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="프로필"
                className="w-14 h-14 rounded-full object-cover ring-1 ring-white/15 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#F59E0B] text-[#0B0C10] flex items-center justify-center text-xl font-extrabold shrink-0">
                {name.charAt(0)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-0.5">
                <h2 className="text-lg font-bold text-[#F8FAFC] truncate">{name}</h2>
                {isKakao && (
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 bg-[#FEE500] rounded-full text-[#191919] shrink-0"
                    title="카카오 연동 계정"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 3c-5.52 0-10 3.58-10 8 0 2.86 1.8 5.37 4.5 6.78l-1.16 4.34c-.1.38.3.7.64.5l4.13-2.76c.62.1 1.25.16 1.89.16 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
                    </svg>
                  </span>
                )}
              </div>
              <p className="text-sm text-[#9CA3AF] truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#F8FAFC]">무료 이용 현황</h3>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] transition-colors"
            >
              이용 안내 보기
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col justify-between p-4 bg-[#161820] rounded-xl border border-white/10">
              <div>
                <div className="font-semibold text-[#F8FAFC] text-sm mb-1">
                  브랜드 실사 · 비교 검증
                </div>
                <div className="text-xs text-[#9CA3AF]">공정위 비교 · 체크리스트 · 리포트</div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div className="text-xs text-[#717784] tabular-nums">
                  현재 {sessionCount}개 브랜드 검증 중
                </div>
                {isAdmin ? (
                  <span className="text-sm font-bold text-emerald-400">관리자 · 무제한 무료</span>
                ) : profileComplete ? (
                  <span className="text-sm font-bold text-emerald-400 tabular-nums">
                    한시적 무료 이용 중 (최대 {PROMO_INFO.maxFreeBrands}개{getPublishedPromoEndDate() ? ` · ${getPublishedPromoEndDate()}` : ''})
                  </span>
                ) : (
                  <span className="text-sm font-bold text-[#F59E0B]">
                    아래 창업 조건 입력 시 무료 해금
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between p-4 bg-[#161820] rounded-xl border border-[#F59E0B]/30">
              <div>
                <div className="font-semibold text-[#F8FAFC] text-sm mb-1 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#F59E0B]" />
                  AI 계약서 · 정보공개서 스캔
                </div>
                <div className="text-xs text-[#D1D5DB]">
                  기간 한정 프로모션 · 창업 조건 입력 시 무료
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div className="text-xs text-[#9CA3AF] tabular-nums">
                  사용 {usedAiScanBrands}개 브랜드
                </div>
                <span className="text-sm font-bold text-[#F59E0B] tabular-nums">
                  {isAdmin || profileComplete ? '전 기능 무료 활성' : '조건 입력 필요'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <span className="w-1 h-4 bg-[#F59E0B] rounded-full" />
          <h2 className="text-sm font-bold text-[#F8FAFC]">검증 기본 설정</h2>
        </div>
        <ProfileClient initialPreferences={profile?.preferences || {}} userId={user.id} />
      </main>
    </div>
  )
}
