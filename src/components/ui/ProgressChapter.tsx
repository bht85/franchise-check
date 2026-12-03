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
    <div className="sticky top-0 bg-[#0B0C10]/92 backdrop-blur-md border-b border-white/10 z-40">
      <div className="max-w-2xl mx-auto px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between relative">
        <Link
          href="/dashboard"
          className="text-[#9CA3AF] hover:text-white transition-colors w-10 h-10 -ml-2 rounded-xl flex items-center justify-center hover:bg-white/5"
          title="저장하고 대시보드로 나가기"
          aria-label="대시보드로 나가기"
        >
          <X size={18} />
        </Link>

        <span className="text-xs font-semibold text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/25 px-3 py-1 rounded-full absolute left-1/2 -translate-x-1/2 max-w-[160px] sm:max-w-[220px] truncate">
          {stepLabel}
        </span>

        <span className="text-xs font-semibold text-[#9CA3AF] tabular-nums">
          {current} / {total}
        </span>
      </div>
      <div className="h-[2px] bg-white/10">
        <div
          className="h-[2px] bg-[#F59E0B] transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
