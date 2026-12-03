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
        'w-full text-left flex items-center justify-between gap-4 cursor-pointer',
        'border rounded-xl px-4 py-3.5 sm:px-5 sm:py-4 transition-all duration-150 active:scale-[0.99]',
        selected
          ? 'border-[#059669] bg-[#ECFDF5]/80 dark:bg-emerald-950/40 ring-1 ring-[#059669]/30'
          : 'border-[#E2E8F0] dark:border-[#293548] bg-white dark:bg-[#0F172A] hover:border-[#94A3B8] dark:hover:border-[#475569] hover:bg-[#F8FAFC] dark:hover:bg-[#182234]'
      )}
    >
      <span
        className={cn(
          'text-sm sm:text-base font-medium leading-snug break-keep flex-1',
          selected
            ? 'text-[#047857] dark:text-[#34D399] font-semibold'
            : 'text-[#0F1C2E] dark:text-[#F1F5F9]'
        )}
      >
        {option_text}
      </span>
      <span
        className={cn(
          'w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors',
          selected
            ? 'text-[#059669] dark:text-[#34D399]'
            : 'border border-[#CBD5E1] dark:border-[#475569]'
        )}
      >
        {selected && <CheckCircle2 size={20} />}
      </span>
    </button>
  )
}
