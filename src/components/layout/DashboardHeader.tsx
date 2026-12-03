'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Plus, UserCircle, LogOut, X } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

interface DashboardHeaderProps {
  sessionCount?: number
  isPremium?: boolean
  initialLoggedIn?: boolean
  initialAvatarUrl?: string | null
}

const NAV_ITEMS = [
  { href: '/dashboard', label: '대시보드' },
  { href: '/resources', label: '실사 자료실' },
  { href: '/pricing', label: '요금제' },
] as const

export default function DashboardHeader({
  sessionCount = 0,
  initialLoggedIn,
  initialAvatarUrl,
}: DashboardHeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createSupabaseBrowserClient()
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl ?? null)
  const [isLoggedIn, setIsLoggedIn] = useState(initialLoggedIn ?? false)

  useEffect(() => {
    if (initialLoggedIn !== undefined) return
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setIsLoggedIn(true)
        const url = user.user_metadata?.avatar_url || user.user_metadata?.picture
        if (url) setAvatarUrl(url)
      }
    })
  }, [supabase, initialLoggedIn])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  // 기본 무료 1개로 제한
  const isLimitReached = sessionCount >= 1

  const handleNewSessionClick = (e: React.MouseEvent) => {
    if (isLimitReached) {
      e.preventDefault()
      setShowPaymentModal(true)
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-5xl h-full mx-auto px-4 sm:px-6 flex justify-between items-center gap-4">
          <div className="flex items-center gap-7 min-w-0">
            <Link href={isLoggedIn ? '/dashboard' : '/'} className="flex items-center gap-2.5 shrink-0">
              <img
                src="/logo.jpg"
                alt="가맹검증 로고"
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10"
              />
              <span className="text-[17px] font-bold text-[#0F1C2E] dark:text-white tracking-tight">
                가맹검증
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
                      active
                        ? 'text-[#0F1C2E] dark:text-white bg-[#F1F4F8] dark:bg-[#182234]'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white hover:bg-[#F1F4F8]/70 dark:hover:bg-[#182234]/60'
                    )}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/session/new"
              onClick={handleNewSessionClick}
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-white bg-[#0F1C2E] dark:bg-[#059669] px-3.5 py-2 rounded-xl hover:bg-[#1A2C47] dark:hover:bg-[#047857] transition-all active:scale-[0.98]"
            >
              <Plus size={15} strokeWidth={2.4} />
              <span className="hidden sm:inline">새 검증</span>
              <span className="sm:hidden">검증</span>
            </Link>

            {isLoggedIn ? (
              <>
                <Link
                  href="/profile"
                  className="w-9 h-9 bg-[#F1F4F8] dark:bg-[#182234] rounded-xl flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:ring-2 hover:ring-[#059669]/40 transition-all overflow-hidden shrink-0"
                  title="내 정보"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="프로필" className="w-full h-full object-cover" />
                  ) : (
                    <UserCircle size={20} />
                  )}
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-9 h-9 bg-[#F1F4F8] dark:bg-[#182234] rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
                  title="로그아웃"
                  aria-label="로그아웃"
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="text-sm font-semibold text-[#0F1C2E] dark:text-white bg-[#F1F4F8] dark:bg-[#182234] hover:bg-[#E2E8F0] dark:hover:bg-[#23314A] px-3.5 py-2 rounded-xl transition-colors"
              >
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* 추가 검증 결제 모달 */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 max-w-sm w-full shadow-2xl max-h-[90dvh] overflow-y-auto relative">
            <button
              onClick={() => setShowPaymentModal(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-lg text-[#64748B] hover:text-[#0F1C2E] dark:hover:text-white hover:bg-[#F1F4F8] dark:hover:bg-[#182234] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="닫기"
            >
              <X size={18} />
            </button>

            <span className="inline-block text-xs font-semibold text-[#059669] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-emerald-950/50 px-2.5 py-1 rounded-full mb-3">
              추가 검증권
            </span>
            <h3 className="text-xl font-bold text-[#0F1C2E] dark:text-white mb-2">새로운 브랜드 검증 추가</h3>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] mb-6 leading-relaxed break-keep">
              무료 검증은 최초 1개 브랜드까지 제공됩니다. 다른 프랜차이즈를 추가로 비교하시려면{' '}
              <strong className="text-[#0F1C2E] dark:text-white font-semibold tabular-nums">5,000원</strong>의 추가 검증권이 필요합니다.
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => router.push('/api/checkout/new-session')}
                className="w-full py-3.5 bg-[#0F1C2E] dark:bg-[#059669] text-white font-semibold rounded-xl hover:bg-[#1A2C47] dark:hover:bg-[#047857] transition-all active:scale-[0.98] cursor-pointer"
              >
                5,000원 결제하고 추가하기
              </button>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="w-full py-3 bg-[#F1F4F8] dark:bg-[#182234] text-[#475569] dark:text-[#CBD5E1] font-semibold rounded-xl hover:bg-[#E2E8F0] dark:hover:bg-[#23314A] transition-colors cursor-pointer"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
