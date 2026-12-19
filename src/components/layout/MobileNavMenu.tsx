'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X, UserCircle, LogOut, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface MobileNavItem {
  href: string
  label: string
  highlight?: boolean
}

interface MobileNavMenuProps {
  items: MobileNavItem[]
  isLoggedIn?: boolean
  loginHref?: string
  avatarUrl?: string | null
  displayName?: string | null
  onLogout?: () => void
}

export default function MobileNavMenu({
  items,
  isLoggedIn = false,
  loginHref = '/login',
  avatarUrl = null,
  displayName = null,
  onLogout,
}: MobileNavMenuProps) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setOpen(false), 0)
    return () => clearTimeout(t)
  }, [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onOutside)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onOutside)
    }
  }, [open])

  return (
    <div ref={wrapperRef} className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? '메뉴 닫기' : '전체 메뉴 열기'}
        aria-expanded={open}
        className="w-9 h-9 rounded-xl bg-white/8 border border-white/12 flex items-center justify-center text-[#F8FAFC] hover:border-[#F59E0B]/50 transition-colors cursor-pointer"
      >
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 z-50 bg-[#0E1016] border-b border-white/15 shadow-[0_24px_48px_rgba(0,0,0,0.85)] px-4 py-3 space-y-2">
          <nav className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const active = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors',
                    active || item.highlight
                      ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
                      : 'bg-[#13151C] text-[#E2E8F0] border-white/10 hover:border-white/25'
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  <ChevronRight size={13} className="opacity-60 shrink-0" />
                </Link>
              )
            })}
          </nav>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
            {isLoggedIn ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="flex-1 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#13151C] border border-white/10 text-xs font-semibold text-[#F8FAFC]"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="프로필" className="w-5 h-5 rounded-full object-cover" />
                  ) : (
                    <UserCircle size={16} className="text-[#F59E0B]" />
                  )}
                  <span className="truncate">
                    {displayName ? `${displayName} · 내 조건 설정` : '내 창업 조건 · 프로필 설정'}
                  </span>
                </Link>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onLogout()
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/6 border border-white/10 text-xs font-semibold text-[#9CA3AF] hover:text-rose-300 cursor-pointer"
                  >
                    <LogOut size={14} />
                    로그아웃
                  </button>
                )}
              </>
            ) : (
              <Link
                href={loginHref}
                onClick={() => setOpen(false)}
                className="w-full text-center py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white"
              >
                카카오 3초 로그인 · 내 검증 저장하기
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
