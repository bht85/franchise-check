import { ReactNode } from 'react'
import Link from 'next/link'
import { LayoutDashboard, Users, Settings, LogOut } from 'lucide-react'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-[#0F1C2E] text-white flex-col hidden md:flex">
        <div className="p-6">
          <h1 className="text-xl font-bold tracking-tight">
            FC-CHECK <span className="text-[#34D399]">ADMIN</span>
          </h1>
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-1">
          <Link href="/admin" className="flex items-center gap-3 px-3 py-2 bg-[#1A2C47] rounded-xl text-white">
            <LayoutDashboard size={20} className="text-[#34D399]" />
            <span className="font-medium">대시보드</span>
          </Link>
          <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2 text-slate-300 hover:bg-[#1A2C47] hover:text-white rounded-xl transition-colors mt-8">
            <LogOut size={20} />
            <span className="font-medium">사용자 모드로 돌아가기</span>
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between md:hidden">
          <h1 className="text-lg font-bold">FC-CHECK ADMIN</h1>
          <Link href="/dashboard" className="text-sm text-gray-500 underline">나가기</Link>
        </header>
        <div className="flex-1 p-8 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
