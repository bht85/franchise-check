import Link from 'next/link'
import { X } from 'lucide-react'

interface ProgressChapterProps {
  current: number
  total: number
  percentage: number
  stepLabel: string
}

export function ProgressChapter({ current, total, percentage, stepLabel }: ProgressChapterProps) {
  return (
    <div className="sticky top-0 bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] z-40">
      <div className="max-w-2xl mx-auto px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between relative">
        <Link
          href="/dashboard"
          className="text-[#64748B] hover:text-[#0F1C2E] dark:hover:text-white transition-colors w-10 h-10 -ml-2 rounded-xl flex items-center justify-center hover:bg-[#F1F4F8] dark:hover:bg-[#182234]"
          title="저장하고 대시보드로 나가기"
          aria-label="대시보드로 나가기"
        >
          <X size={18} />
        </Link>

        <span className="text-xs font-semibold text-[#047857] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-emerald-950/60 border border-[#A7F3D0]/70 dark:border-emerald-900 px-3 py-1 rounded-full absolute left-1/2 -translate-x-1/2 max-w-[160px] sm:max-w-[220px] truncate">
          {stepLabel}
        </span>

        <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] tabular-nums">
          {current} / {total}
        </span>
      </div>
      <div className="h-1 bg-[#E2E8F0] dark:bg-[#1E293B]">
        <div
          className="h-1 bg-[#059669] transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
