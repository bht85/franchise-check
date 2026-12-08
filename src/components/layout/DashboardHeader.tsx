'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Plus, UserCircle, LogOut } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import OnboardingModal from '@/components/ui/OnboardingModal'
import { useLoginHref } from '@/lib/use-login-href'

interface DashboardHeaderProps {
  sessionCount?: number
  isPremium?: boolean
  initialLoggedIn?: boolean
  initialAvatarUrl?: string | null
}

export default function DashboardHeader({
  initialLoggedIn,
  initialAvatarUrl,
}: DashboardHeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const loginHref = useLoginHref(pathname || '/dashboard')
  const supabase = createSupabaseBrowserClient()
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl ?? null)
  const [isLoggedIn, setIsLoggedIn] = useState(initialLoggedIn ?? false)

  useEffect(() => {
    if (initialLoggedIn !== undefined) return
    if (typeof document === 'undefined') return
    const hasAuthCookie = document.cookie
      .split(';')
      .some((part) => part.trim().startsWith('sb-'))
    if (!hasAuthCookie) return
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setIsLoggedIn(true)
        const url = user.user_metadata?.avatar_url || user.user_metadata?.picture
        if (url) setAvatarUrl(url)
      }
    })
  }, [supabase, initialLoggedIn])

  const navItems = [
    ...(isLoggedIn ? [{ href: '/dashboard', label: '대시보드' }] : []),
    { href: '/compare', label: '브랜드 비교표' },
    { href: '/area', label: '상권 밀집도' },
    { href: '/grants', label: '지원금 공고' },
    { href: '/tools', label: '무료 계산기' },
    { href: '/pricing', label: '이용 안내' },
  ]

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  return (
    <>
    <header className="sticky top-0 z-40 bg-[#0B0C10]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-5xl h-16 mx-auto px-4 sm:px-6 flex justify-between items-center gap-4">
        <div className="flex items-center gap-7 min-w-0">
          <Link href={isLoggedIn ? '/dashboard' : '/'} className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-white/15"
            />
            <span className="text-[17px] font-bold text-white tracking-tight">가맹검증</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
                    active
                      ? 'text-[#F59E0B] bg-white/8 font-semibold'
                      : 'text-[#9CA3AF] hover:text-white hover:bg-white/5'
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
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-[#0B0C10] bg-[#F59E0B] px-3.5 py-2 rounded-xl hover:bg-[#FBBF24] transition-all active:scale-[0.98]"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span className="hidden sm:inline">새 브랜드 검증</span>
            <span className="sm:hidden">새 검증</span>
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/profile"
                className="w-9 h-9 bg-white/8 border border-white/10 rounded-xl flex items-center justify-center text-[#CBD5E1] hover:border-[#F59E0B]/50 transition-all overflow-hidden shrink-0"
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
                className="w-9 h-9 bg-white/8 border border-white/10 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-rose-400 hover:border-rose-500/40 transition-colors shrink-0 cursor-pointer"
                title="로그아웃"
                aria-label="로그아웃"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <Link
              href={loginHref}
              className="text-sm font-semibold text-white bg-white/8 border border-white/12 hover:bg-white/14 px-3.5 py-2 rounded-xl transition-colors"
            >
              로그인
            </Link>
          )}
        </div>
      </div>

      {/* 모바일 전용 빠른 메뉴 바 */}
      <nav className="md:hidden border-t border-white/8 px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors border',
                active
                  ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40 font-bold'
                  : 'text-[#CBD5E1] bg-white/5 border-white/10 hover:text-white'
              )}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>
    </header>
    <OnboardingModal isLoggedIn={isLoggedIn} />
    </>
  )
}
