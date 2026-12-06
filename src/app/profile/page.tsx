import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Sparkles, ArrowRight } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import DashboardHeader from '@/components/layout/DashboardHeader'
import ProfileClient from '@/components/profile/ProfileClient'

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

  const prefs = (profile?.preferences as Record<string, string | number> | null) ?? {}
  const extraCredits = Number(prefs.extra_session_credits ?? 0)
  const premiumCredits = Number(prefs.premium_credits ?? 0)

  const sessionCount = sessions?.length || 0
  const isPremium = sessions?.some((s) => s.is_premium) || premiumCredits > 0

  const isKakao =
    user.app_metadata?.provider === 'kakao' ||
    user.identities?.some((id) => id.provider === 'kakao')
  const name = user.user_metadata?.full_name || user.user_metadata?.name || '카카오 사용자'
  const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture
  const basicRemaining = Math.max(1 - sessionCount, 0) + extraCredits

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <DashboardHeader
        sessionCount={sessionCount}
        isPremium={isPremium}
        initialLoggedIn
        initialAvatarUrl={avatarUrl ?? null}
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
            <h3 className="text-sm font-bold text-[#F8FAFC]">보유 검증권</h3>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] transition-colors"
            >
              요금제 보기
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col justify-between p-4 bg-[#161820] rounded-xl border border-white/10">
              <div>
                <div className="font-semibold text-[#F8FAFC] text-sm mb-1">
                  기본 가맹검증
                </div>
                <div className="text-xs text-[#9CA3AF]">최초 1회 무료 제공</div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div className="text-xs text-[#717784] tabular-nums">추가 시 5,000원</div>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    basicRemaining > 0 ? 'text-[#F59E0B]' : 'text-[#717784]'
                  }`}
                >
                  잔여 {basicRemaining}회
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between p-4 bg-[#161820] rounded-xl border border-[#F59E0B]/30">
              <div>
                <div className="font-semibold text-[#F8FAFC] text-sm mb-1 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#F59E0B]" />
                  프리미엄 AI 분석
                </div>
                <div className="text-xs text-[#D1D5DB]">
                  정보공개서 · 계약서 심층 리포트
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div className="text-xs text-[#F59E0B] font-medium tabular-nums">
                  1회 5,000원
                </div>
                {premiumCredits > 0 ? (
                  <span className="text-sm font-bold text-[#F59E0B] tabular-nums">
                    잔여 {premiumCredits}회
                  </span>
                ) : isPremium ? (
                  <span className="text-sm font-bold text-[#F59E0B]">활성화됨</span>
                ) : (
                  <Link
                    href="/pricing"
                    className="text-xs font-bold text-[#0B0C10] bg-[#F59E0B] hover:bg-[#FBBF24] px-3 py-1.5 rounded-lg transition-colors"
                  >
                    안내 보기
                  </Link>
                )}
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
