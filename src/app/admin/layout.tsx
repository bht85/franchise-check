import { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { LayoutDashboard, LogOut } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'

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
      <aside className="w-64 bg-[#13151C] border-r border-white/10 text-[#F8FAFC] flex-col hidden md:flex">
        <div className="p-6 border-b border-white/10">
          <h1 className="text-xl font-black tracking-tight">
            FC-CHECK <span className="text-[#F59E0B]">ADMIN</span>
          </h1>
        </div>

        <nav className="flex-1 px-4 py-5 space-y-1.5">
          <Link
            href="/admin"
            className="flex items-center gap-3 px-3.5 py-2.5 bg-[#161820] border border-[#F59E0B]/30 rounded-xl text-[#F8FAFC]"
          >
            <LayoutDashboard size={18} className="text-[#F59E0B]" />
            <span className="font-semibold text-sm">대시보드</span>
          </Link>
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-3.5 py-2.5 text-[#9CA3AF] hover:bg-[#161820] hover:text-[#F8FAFC] rounded-xl transition-colors mt-6"
          >
            <LogOut size={18} />
            <span className="font-medium text-sm">사용자 모드로 돌아가기</span>
          </Link>
        </nav>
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
        <div className="flex-1 p-6 sm:p-8 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
