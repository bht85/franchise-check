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

  const sessionCount = sessions?.length || 0
  const isPremium = sessions?.some((s) => s.is_premium) || false

  const isKakao =
    user.app_metadata?.provider === 'kakao' ||
    user.identities?.some((id) => id.provider === 'kakao')
  const name = user.user_metadata?.full_name || user.user_metadata?.name || '카카오 사용자'
  const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture
  const basicRemaining = Math.max(1 - sessionCount, 0)

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A]">
      <DashboardHeader
        sessionCount={sessionCount}
        isPremium={isPremium}
        initialLoggedIn
        initialAvatarUrl={avatarUrl ?? null}
      />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-7">
          <h1 className="text-2xl font-extrabold text-[#0F1C2E] dark:text-white tracking-tight">
            내 정보 관리
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-1">
            계정 정보, 보유 검증권, 기본 창업 조건을 관리합니다.
          </p>
        </div>

        {/* 계정 프로필 & 보유 검증권 */}
        <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] mb-8">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="프로필"
                className="w-14 h-14 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#0F1C2E] text-white flex items-center justify-center text-xl font-bold shrink-0">
                {name.charAt(0)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-0.5">
                <h2 className="text-lg font-bold text-[#0F1C2E] dark:text-white truncate">{name}</h2>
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
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F1C2E] dark:text-white">보유 검증권</h3>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:underline"
            >
              요금제 보기
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col justify-between p-4 bg-[#F7F8FA] dark:bg-[#182234] rounded-xl border border-[#E2E8F0] dark:border-[#293548]">
              <div>
                <div className="font-semibold text-[#0F1C2E] dark:text-white text-sm mb-1">
                  기본 가맹검증
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">최초 1회 무료 제공</div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">추가 시 5,000원</div>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    basicRemaining > 0
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  잔여 {basicRemaining}회
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between p-4 bg-[#ECFDF5]/70 dark:bg-emerald-950/30 rounded-xl border border-[#A7F3D0] dark:border-emerald-900/60">
              <div>
                <div className="font-semibold text-[#0F1C2E] dark:text-white text-sm mb-1 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#059669] dark:text-[#34D399]" />
                  프리미엄 AI 분석
                </div>
                <div className="text-xs text-[#047857] dark:text-emerald-300/80">
                  정보공개서·계약서 심층 리포트
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div className="text-xs text-[#047857] dark:text-[#34D399] font-medium tabular-nums">
                  1회 5,000원
                </div>
                {isPremium ? (
                  <span className="text-sm font-bold text-[#059669] dark:text-[#34D399]">활성화됨</span>
                ) : (
                  <Link
                    href="/pricing"
                    className="text-xs font-semibold text-white bg-[#0F1C2E] dark:bg-[#059669] hover:bg-[#1A2C47] dark:hover:bg-[#047857] px-3 py-1.5 rounded-lg transition-colors"
                  >
                    안내 보기
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        <h2 className="text-sm font-bold text-[#0F1C2E] dark:text-white mb-3">검증 기본 설정</h2>
        <ProfileClient initialPreferences={profile?.preferences || {}} userId={user.id} />
      </main>
    </div>
  )
}
