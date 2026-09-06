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
    <div className="sticky top-0 bg-white border-b border-[#E5E7EB] z-50">
      <div className="max-w-2xl mx-auto px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between relative">
        <Link 
          href="/dashboard"
          className="text-[#737983] hover:text-[#171A1F] transition-colors w-11 h-11 -ml-2 rounded-lg flex items-center justify-center hover:bg-gray-100"
          title="저장하고 대시보드로 나가기"
        >
          <X size={18} />
        </Link>
        
        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full absolute left-1/2 -translate-x-1/2 max-w-[130px] sm:max-w-[200px] truncate">
          {stepLabel}
        </span>
        
        <span className="text-xs font-medium text-[#737983]">
          {current} / {total}
        </span>
      </div>
      <div className="h-0.5 bg-[#E5E7EB]">
        <div
          className="h-0.5 bg-indigo-500 transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
