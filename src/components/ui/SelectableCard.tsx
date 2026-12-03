'use client'

import { CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SelectableCardProps {
  option_key: string
  option_text: string
  selected: boolean
  onClick: () => void
}

export function SelectableCard({ option_text, selected, onClick }: SelectableCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full text-left flex items-center justify-between gap-3 cursor-pointer',
        'border rounded-xl px-3.5 py-2.5 sm:px-5 sm:py-3.5 transition-all duration-150 active:scale-[0.99] backdrop-blur-sm',
        selected
          ? 'border-[#F59E0B] bg-[#F59E0B]/15 ring-1 ring-[#F59E0B]/40'
          : 'border-white/12 bg-[#161820]/85 hover:border-white/25 hover:bg-[#1C1F2A]/90'
      )}
    >
      <span
        className={cn(
          'text-sm sm:text-base font-medium leading-snug break-keep flex-1',
          selected ? 'text-[#FDE68A] font-semibold' : 'text-[#F1F5F9]'
        )}
      >
        {option_text}
      </span>
      <span
        className={cn(
          'w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors',
          selected ? 'text-[#F59E0B]' : 'border border-white/25'
        )}
      >
        {selected && <CheckCircle2 size={20} />}
      </span>
    </button>
  )
}
