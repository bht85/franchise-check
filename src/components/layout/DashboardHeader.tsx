'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Plus, UserCircle, LogOut, CheckCircle2, ArrowRight, X } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import OnboardingModal from '@/components/ui/OnboardingModal'
import MobileNavMenu from '@/components/layout/MobileNavMenu'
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
  const [isAuthChecking, setIsAuthChecking] = useState(initialLoggedIn === undefined)
  const [unlockToastOpen, setUnlockToastOpen] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.sessionStorage.getItem('fc_just_unlocked_toast') === '1') {
      window.sessionStorage.removeItem('fc_just_unlocked_toast')
      Promise.resolve().then(() => setUnlockToastOpen(true))
    }
  }, [pathname])

  useEffect(() => {
    if (!unlockToastOpen) return
    const t = setTimeout(() => setUnlockToastOpen(false), 7000)
    return () => clearTimeout(t)
  }, [unlockToastOpen])

  useEffect(() => {
    if (initialLoggedIn !== undefined) {
      Promise.resolve().then(() => setIsAuthChecking(false))
      return
    }
    if (typeof document === 'undefined') return
    const hasAuthCookie = document.cookie
      .split(';')
      .some((part) => part.trim().startsWith('sb-'))
    if (!hasAuthCookie) {
      Promise.resolve().then(() => setIsAuthChecking(false))
      return
    }
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (user) {
          setIsLoggedIn(true)
          const url = user.user_metadata?.avatar_url || user.user_metadata?.picture
          if (url) setAvatarUrl(url)
        }
      })
      .finally(() => {
        setIsAuthChecking(false)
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
      <div className="max-w-5xl h-14 sm:h-16 mx-auto px-4 sm:px-6 flex justify-between items-center gap-3 sm:gap-4">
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
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs sm:text-sm font-bold text-[#0B0C10] bg-[#F59E0B] px-3 sm:px-3.5 py-2 rounded-xl hover:bg-[#FBBF24] transition-all active:scale-[0.98]"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span className="hidden sm:inline">새 브랜드 검증</span>
            <span className="sm:hidden">새 검증</span>
          </Link>

          {isAuthChecking ? (
            <div
              className="hidden md:flex items-center gap-2"
              aria-hidden="true"
            >
              <div className="w-20 h-9 rounded-xl bg-white/8 animate-pulse" />
              <div className="w-20 h-9 rounded-xl bg-white/8 animate-pulse" />
            </div>
          ) : isLoggedIn ? (
            <>
              <Link
                href="/profile"
                className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-white/8 border border-white/12 rounded-xl text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-[#F59E0B]/50 transition-all shrink-0 whitespace-nowrap"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="프로필" className="w-5 h-5 rounded-full object-cover" />
                ) : (
                  <UserCircle size={16} className="text-[#F59E0B]" />
                )}
                <span>내 정보</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-white/8 border border-white/12 rounded-xl text-xs font-semibold text-[#9CA3AF] hover:text-rose-300 hover:border-rose-500/40 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                <LogOut size={15} />
                <span>로그아웃</span>
              </button>
            </>
          ) : (
            <Link
              href={loginHref}
              className="hidden md:inline-flex items-center min-h-[40px] text-sm font-semibold text-white bg-white/8 border border-white/12 hover:bg-white/14 px-3.5 py-2 rounded-xl transition-colors whitespace-nowrap"
            >
              로그인
            </Link>
          )}

          <MobileNavMenu
            items={navItems}
            isLoggedIn={isLoggedIn}
            loginHref={loginHref}
            avatarUrl={avatarUrl}
            onLogout={handleLogout}
          />
        </div>
      </div>
    </header>
    <OnboardingModal isLoggedIn={isLoggedIn} />
    {unlockToastOpen && (
      <div
        role="status"
        className="fixed bottom-5 right-4 left-4 sm:left-auto sm:max-w-md z-50 bg-[#161820] border border-emerald-500/45 rounded-2xl p-4 shadow-2xl flex items-start gap-3"
      >
        <CheckCircle2 size={20} className="text-emerald-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold text-white">무료 검증이 열렸어요!</p>
          <p className="text-xs text-[#CBD5E1] mt-0.5 break-keep">
            이제 브랜드를 골라 59항목(기본 50 + 조건부 9) 체크리스트와 AI 서류 스캔을 무료로 진행할 수 있습니다.
          </p>
          <Link
            href="/session/new"
            onClick={() => setUnlockToastOpen(false)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-[#F59E0B] hover:text-[#FBBF24]"
          >
            새 브랜드 검증 시작하기
            <ArrowRight size={13} />
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setUnlockToastOpen(false)}
          aria-label="안내 닫기"
          className="text-[#9CA3AF] hover:text-white p-1 cursor-pointer shrink-0"
        >
          <X size={15} />
        </button>
      </div>
    )}
    </>
  )
}
