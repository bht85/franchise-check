'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Users, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'

const ADMIN_ITEMS = [
  { href: '/admin', label: '대시보드 요약', icon: LayoutDashboard },
  { href: '/admin/members', label: '수집 회원 · 창업 DB', icon: Users },
] as const

export function AdminSidebarNav() {
  const pathname = usePathname()

  return (
    <nav className="flex-1 px-4 py-5 space-y-1.5">
      {ADMIN_ITEMS.map((item) => {
        const Icon = item.icon
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors text-sm',
              active
                ? 'bg-[#161820] border border-[#F59E0B]/35 text-[#F8FAFC] font-semibold'
                : 'text-[#9CA3AF] hover:bg-[#161820] hover:text-[#F8FAFC] font-medium border border-transparent'
            )}
          >
            <Icon size={18} className={active ? 'text-[#F59E0B]' : 'text-[#717784]'} />
            <span>{item.label}</span>
          </Link>
        )
      })}

      <Link
        href="/dashboard"
        className="flex items-center gap-3 px-3.5 py-2.5 text-[#9CA3AF] hover:bg-[#161820] hover:text-[#F8FAFC] rounded-xl transition-colors mt-6"
      >
        <LogOut size={18} />
        <span className="font-medium text-sm">사용자 모드로 돌아가기</span>
      </Link>
    </nav>
  )
}

export function AdminMobileNav() {
  const pathname = usePathname()

  return (
    <div className="md:hidden border-b border-white/10 bg-[#13151C] px-4 py-2 flex items-center gap-2 overflow-x-auto">
      {ADMIN_ITEMS.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border',
              active
                ? 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/35'
                : 'text-[#9CA3AF] border-transparent hover:text-white'
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </div>
  )
}
