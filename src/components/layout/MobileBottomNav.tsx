'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, LayoutDashboard, Scale, Calculator, Landmark, PlusCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function MobileBottomNav({ isLoggedIn }: { isLoggedIn: boolean }) {
  const pathname = usePathname()

  const tabs = [
    isLoggedIn
      ? { href: '/dashboard', label: '대시보드', icon: LayoutDashboard }
      : { href: '/', label: '홈', icon: Home },
    { href: '/compare', label: '비교표', icon: Scale },
    { href: '/session/new', label: '새 검증', icon: PlusCircle, cta: true },
    { href: '/tools', label: '계산기', icon: Calculator },
    { href: '/grants', label: '지원금', icon: Landmark },
  ]

  return (
    <nav
      aria-label="모바일 하단 메뉴"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B0C10]/96 backdrop-blur-md border-t border-white/12 px-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active =
            tab.href === '/'
              ? pathname === '/'
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-xs font-semibold transition-colors',
                tab.cta
                  ? 'text-[#F59E0B] font-extrabold'
                  : active
                  ? 'text-[#F59E0B]'
                  : 'text-[#A8B0BE] hover:text-white'
              )}
            >
              <Icon size={18} strokeWidth={active || tab.cta ? 2.4 : 2} />
              <span>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
