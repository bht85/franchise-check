'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Plus, UserCircle, LogOut, CheckCircle2, ArrowRight, X, ChevronDown } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import BrandLogo from '@/components/ui/BrandLogo'
import OnboardingModal from '@/components/ui/OnboardingModal'
import MobileNavMenu from '@/components/layout/MobileNavMenu'
import MobileBottomNav from '@/components/layout/MobileBottomNav'
import { useLoginHref } from '@/lib/use-login-href'

interface DashboardHeaderProps {
  sessionCount?: number
  isPremium?: boolean
  initialLoggedIn?: boolean
  initialAvatarUrl?: string | null
  initialDisplayName?: string | null
}

export default function DashboardHeader({
  initialLoggedIn,
  initialAvatarUrl,
  initialDisplayName,
}: DashboardHeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const loginHref = useLoginHref(pathname || '/dashboard')
  const supabase = createSupabaseBrowserClient()
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl ?? null)
  const [displayName, setDisplayName] = useState<string | null>(initialDisplayName ?? null)
  const [isLoggedIn, setIsLoggedIn] = useState(initialLoggedIn ?? false)
  const [isAuthChecking, setIsAuthChecking] = useState(() => {
    if (initialLoggedIn !== undefined) return false
    if (typeof document !== 'undefined') {
      return document.cookie.split(';').some((part) => part.trim().startsWith('sb-'))
    }
    return false
  })
  const [unlockToastOpen, setUnlockToastOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!moreOpen) return
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      window.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  useEffect(() => {
    Promise.resolve().then(() => setMoreOpen(false))
  }, [pathname])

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
          const name =
            (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
            (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
            user.email?.split('@')[0]?.trim() ||
            null
          if (name) setDisplayName(name)
        }
      })
      .finally(() => {
        setIsAuthChecking(false)
      })
  }, [supabase, initialLoggedIn])

  // 데스크톱 상단바는 핵심 4개 + "더보기"로 정리해 좁은 화면에서도 잘림·겹침 방지
  const coreNavItems = isLoggedIn
    ? [
        { href: '/dashboard', label: '대시보드' },
        { href: '/compare', label: '브랜드 비교' },
        { href: '/grants', label: '지원금' },
        { href: '/tools', label: '계산기' },
      ]
    : [
        { href: '/compare', label: '브랜드 비교' },
        { href: '/area', label: '상권 밀집도' },
        { href: '/grants', label: '지원금' },
        { href: '/tools', label: '계산기' },
      ]

  const moreNavItems = [
    ...(isLoggedIn ? [{ href: '/area', label: '상권 밀집도' }] : []),
    { href: '/pricing', label: '이용 안내' },
    { href: '/resources', label: '계약 전 확인처' },
    { href: '/about', label: '회사 소개' },
  ]

  const mobileDrawerItems = [
    ...(isLoggedIn ? [{ href: '/dashboard', label: '대시보드', highlight: true }] : []),
    { href: '/compare', label: '브랜드 비교표', highlight: !isLoggedIn },
    { href: '/area', label: '상권 밀집도' },
    { href: '/grants', label: '지원금 공고' },
    { href: '/tools', label: '무료 계산기' },
    { href: '/pricing', label: '이용 안내' },
    { href: '/resources', label: '계약 전 확인처' },
    { href: '/session/new', label: '새 브랜드 검증' },
  ]

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <>
    <header className="sticky top-0 z-40 bg-[#0B0C10]/94 backdrop-blur-md border-b border-white/10">
      <div className="max-w-6xl h-14 sm:h-16 mx-auto px-4 sm:px-6 flex justify-between items-center gap-3">
        <div className="flex items-center gap-5 lg:gap-7 shrink-0">
          <Link href={isLoggedIn ? '/dashboard' : '/'} className="flex items-center gap-2 shrink-0">
            <BrandLogo size="md" />
            <span className="text-[17px] font-bold text-white tracking-tight whitespace-nowrap">가맹검증</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {coreNavItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'px-2.5 lg:px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0',
                    active
                      ? 'text-[#F59E0B] bg-white/8 font-semibold'
                      : 'text-[#9CA3AF] hover:text-white hover:bg-white/5'
                  )}
                >
                  {item.label}
                </Link>
              )
            })}

            <div ref={moreRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMoreOpen((p) => !p)}
                aria-expanded={moreOpen}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 lg:px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer',
                  moreNavItems.some((m) => pathname === m.href)
                    ? 'text-[#F59E0B] bg-white/8 font-semibold'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/5'
                )}
              >
                <span>더보기</span>
                <ChevronDown size={14} className={cn('transition-transform', moreOpen && 'rotate-180')} />
              </button>

              {moreOpen && (
                <div className="absolute left-0 top-full mt-2 w-44 rounded-xl bg-[#161820] border border-white/12 shadow-2xl py-1.5 z-50">
                  {moreNavItems.map((item) => {
                    const active = pathname === item.href
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          'block px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap',
                          active
                            ? 'text-[#F59E0B] bg-white/6'
                            : 'text-[#CBD5E1] hover:text-white hover:bg-white/6'
                        )}
                      >
                        {item.label}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/session/new"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-xs sm:text-sm font-bold text-[#0B0C10] bg-[#F59E0B] px-3 sm:px-3.5 py-2 rounded-xl hover:bg-[#FBBF24] transition-all active:scale-[0.98]"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span className="hidden lg:inline">새 브랜드 검증</span>
            <span className="lg:hidden">새 검증</span>
          </Link>

          {isAuthChecking ? (
            <div
              className="hidden md:flex items-center gap-2 shrink-0"
              aria-hidden="true"
            >
              <span className="inline-flex items-center justify-center px-3 min-w-[78px] min-h-[40px] rounded-xl bg-white/6 border border-white/10 text-xs font-semibold text-transparent select-none animate-pulse">
                내 정보
              </span>
              <span className="inline-flex items-center justify-center px-3 min-w-[82px] min-h-[40px] rounded-xl bg-white/6 border border-white/10 text-xs font-semibold text-transparent select-none animate-pulse">
                로그아웃
              </span>
            </div>
          ) : isLoggedIn ? (
            <>
              <Link
                href="/profile"
                title={displayName ? `${displayName} · 내 정보` : '내 정보'}
                className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-[40px] bg-white/8 border border-white/12 rounded-xl text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-[#F59E0B]/50 transition-all shrink-0 whitespace-nowrap"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="프로필" className="w-5 h-5 rounded-full object-cover" />
                ) : (
                  <UserCircle size={16} className="text-[#F59E0B]" />
                )}
                <span className="max-w-[96px] truncate">{displayName || '내 정보'}</span>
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
              className="hidden md:inline-flex items-center min-h-[40px] text-sm font-semibold text-white bg-white/8 border border-white/12 hover:bg-white/14 px-3.5 py-2 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              로그인
            </Link>
          )}

          <MobileNavMenu
            items={mobileDrawerItems}
            isLoggedIn={isLoggedIn}
            loginHref={loginHref}
            avatarUrl={avatarUrl}
            displayName={displayName}
            onLogout={handleLogout}
          />
        </div>
      </div>
    </header>
    <MobileBottomNav isLoggedIn={isLoggedIn} />
    <OnboardingModal isLoggedIn={isLoggedIn} />
    {unlockToastOpen && (
      <div
        role="status"
        className="fixed bottom-20 md:bottom-5 right-4 left-4 sm:left-auto sm:max-w-md z-50 bg-[#161820] border border-emerald-500/45 rounded-2xl p-4 shadow-2xl flex items-start gap-3"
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
