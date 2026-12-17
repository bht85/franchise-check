import type { Metadata } from 'next'
import { ReactNode } from 'react'

export const metadata: Metadata = {
  title: '관리자 대시보드 | 가맹검증',
  robots: { index: false, follow: false },
}
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { AdminSidebarNav, AdminMobileNav } from '@/components/admin/AdminNavLinks'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }
  if (!isAdminUser(user.email)) {
    redirect('/dashboard')
  }

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-[#13151C] border-r border-white/10 text-[#F8FAFC] flex-col hidden md:flex shrink-0">
        <div className="p-6 border-b border-white/10">
          <h1 className="text-xl font-black tracking-tight">
            FC-CHECK <span className="text-[#F59E0B]">ADMIN</span>
          </h1>
        </div>

        <AdminSidebarNav />
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-[#13151C] border-b border-white/10 px-6 py-4 flex items-center justify-between md:hidden">
          <h1 className="text-base font-black tracking-tight">
            FC-CHECK <span className="text-[#F59E0B]">ADMIN</span>
          </h1>
          <Link href="/dashboard" className="text-xs font-semibold text-[#9CA3AF] hover:text-[#F8FAFC] underline underline-offset-2">
            나가기
          </Link>
        </header>
        <AdminMobileNav />
        <div className="flex-1 p-5 sm:p-8 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
