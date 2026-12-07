'use client'

import { useRef } from 'react'
import { RotateCcw, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PresetConfig {
  presetsMan: Array<{ label: string; man: number }>
  incrementsMan: Array<{ label: string; man: number }>
}

const DEFAULT_PRESET_CONFIG: PresetConfig = {
  presetsMan: [
    { label: '1,000만', man: 1000 },
    { label: '3,000만', man: 3000 },
    { label: '5,000만', man: 5000 },
    { label: '7,000만', man: 7000 },
    { label: '1억', man: 10000 },
  ],
  incrementsMan: [
    { label: '+1,000만', man: 1000 },
    { label: '+500만', man: 500 },
    { label: '+100만', man: 100 },
  ],
}

const QUESTION_AMOUNT_PRESETS: Record<string, PresetConfig> = {
  own_capital: {
    presetsMan: [
      { label: '3,000만', man: 3000 },
      { label: '5,000만', man: 5000 },
      { label: '7,000만', man: 7000 },
      { label: '1억', man: 10000 },
      { label: '1.5억', man: 15000 },
      { label: '2억', man: 20000 },
    ],
    incrementsMan: [
      { label: '+1,000만', man: 1000 },
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  hq_claimed_total_cost: {
    presetsMan: [
      { label: '5,000만', man: 5000 },
      { label: '7,000만', man: 7000 },
      { label: '1억', man: 10000 },
      { label: '1.3억', man: 13000 },
      { label: '1.7억', man: 17000 },
      { label: '2억+', man: 20000 },
    ],
    incrementsMan: [
      { label: '+1,000만', man: 1000 },
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  hq_claimed_monthly_sales: {
    presetsMan: [
      { label: '1,500만', man: 1500 },
      { label: '2,500만', man: 2500 },
      { label: '3,500만', man: 3500 },
      { label: '5,000만', man: 5000 },
      { label: '7,000만', man: 7000 },
      { label: '1억', man: 10000 },
    ],
    incrementsMan: [
      { label: '+1,000만', man: 1000 },
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  disclosure_avg_sales: {
    presetsMan: [
      { label: '1,500만', man: 1500 },
      { label: '2,500만', man: 2500 },
      { label: '3,500만', man: 3500 },
      { label: '5,000만', man: 5000 },
      { label: '7,000만', man: 7000 },
    ],
    incrementsMan: [
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  owner_actual_sales: {
    presetsMan: [
      { label: '1,500만', man: 1500 },
      { label: '2,500만', man: 2500 },
      { label: '3,500만', man: 3500 },
      { label: '5,000만', man: 5000 },
      { label: '7,000만', man: 7000 },
    ],
    incrementsMan: [
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  hq_claimed_franchise_fee: {
    presetsMan: [
      { label: '면제(0원)', man: 0 },
      { label: '300만', man: 300 },
      { label: '500만', man: 500 },
      { label: '1,000만', man: 1000 },
      { label: '1,500만', man: 1500 },
      { label: '2,000만', man: 2000 },
    ],
    incrementsMan: [
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
  franchise_fee_confirmed: {
    presetsMan: [
      { label: '면제(0원)', man: 0 },
      { label: '300만', man: 300 },
      { label: '500만', man: 500 },
      { label: '1,000만', man: 1000 },
      { label: '1,500만', man: 1500 },
      { label: '2,000만', man: 2000 },
    ],
    incrementsMan: [
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
  education_fee_confirmed: {
    presetsMan: [
      { label: '면제(0원)', man: 0 },
      { label: '100만', man: 100 },
      { label: '200만', man: 200 },
      { label: '300만', man: 300 },
      { label: '500만', man: 500 },
    ],
    incrementsMan: [
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
  deposit_confirmed: {
    presetsMan: [
      { label: '없음(0원)', man: 0 },
      { label: '200만', man: 200 },
      { label: '500만', man: 500 },
      { label: '1,000만', man: 1000 },
      { label: '2,000만', man: 2000 },
    ],
    incrementsMan: [
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  interior_cost_per_pyeong: {
    presetsMan: [
      { label: '130만', man: 130 },
      { label: '160만', man: 160 },
      { label: '180만', man: 180 },
      { label: '220만', man: 220 },
      { label: '260만', man: 260 },
      { label: '300만', man: 300 },
    ],
    incrementsMan: [
      { label: '+50만', man: 50 },
      { label: '+10만', man: 10 },
    ],
  },
  equipment_cost_confirmed: {
    presetsMan: [
      { label: '1,000만', man: 1000 },
      { label: '2,000만', man: 2000 },
      { label: '3,000만', man: 3000 },
      { label: '4,500만', man: 4500 },
      { label: '6,000만', man: 6000 },
    ],
    incrementsMan: [
      { label: '+1,000만', man: 1000 },
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  pos_cost_confirmed: {
    presetsMan: [
      { label: '무상지원(0원)', man: 0 },
      { label: '100만', man: 100 },
      { label: '200만', man: 200 },
      { label: '300만', man: 300 },
      { label: '500만', man: 500 },
    ],
    incrementsMan: [
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
  monthly_rent_estimated: {
    presetsMan: [
      { label: '100만', man: 100 },
      { label: '150만', man: 150 },
      { label: '220만', man: 220 },
      { label: '300만', man: 300 },
      { label: '450만', man: 450 },
      { label: '600만', man: 600 },
    ],
    incrementsMan: [
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
      { label: '+10만', man: 10 },
    ],
  },
  monthly_labor_cost: {
    presetsMan: [
      { label: '직접운영(0원)', man: 0 },
      { label: '150만', man: 150 },
      { label: '300만', man: 300 },
      { label: '450만', man: 450 },
      { label: '650만', man: 650 },
      { label: '900만', man: 900 },
    ],
    incrementsMan: [
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
  initial_operating_fund: {
    presetsMan: [
      { label: '500만', man: 500 },
      { label: '1,000만', man: 1000 },
      { label: '1,500만', man: 1500 },
      { label: '2,000만', man: 2000 },
      { label: '3,000만', man: 3000 },
    ],
    incrementsMan: [
      { label: '+500만', man: 500 },
      { label: '+100만', man: 100 },
    ],
  },
  monthly_loan_payment: {
    presetsMan: [
      { label: '50만', man: 50 },
      { label: '100만', man: 100 },
      { label: '150만', man: 150 },
      { label: '200만', man: 200 },
      { label: '300만', man: 300 },
    ],
    incrementsMan: [
      { label: '+50만', man: 50 },
      { label: '+10만', man: 10 },
    ],
  },
  target_monthly_profit: {
    presetsMan: [
      { label: '300만', man: 300 },
      { label: '500만', man: 500 },
      { label: '700만', man: 700 },
      { label: '1,000만', man: 1000 },
      { label: '1,500만', man: 1500 },
    ],
    incrementsMan: [
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
  monthly_living_cost: {
    presetsMan: [
      { label: '150만', man: 150 },
      { label: '250만', man: 250 },
      { label: '350만', man: 350 },
      { label: '500만', man: 500 },
    ],
    incrementsMan: [
      { label: '+100만', man: 100 },
      { label: '+50만', man: 50 },
    ],
  },
}

function formatKoreanManReadout(man: number): string {
  if (man <= 0) return ''
  if (man >= 10000) {
    const eok = Math.floor(man / 10000)
    const rest = man % 10000
    return rest > 0 ? `${eok}억 ${rest.toLocaleString()}만원` : `${eok}억원`
  }
  return `${man.toLocaleString()}만원`
}

interface AmountFieldProps {
  value: string
  onChange: (v: string) => void
  onConfirmNext?: () => void
  hasNext?: boolean
  questionKey?: string
  placeholder?: string
  unit?: string
}

export function AmountField({
  value,
  onChange,
  onConfirmNext,
  hasNext = true,
  questionKey,
  placeholder = '0',
  unit = '만원',
}: AmountFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const hasExplicitZero = value === '0'
  const rawWon = value ? Number(value.replace(/[^0-9]/g, '')) : 0
  const currentMan = rawWon > 0 ? Math.floor(rawWon / 10000) : 0
  const formatted = hasExplicitZero ? '0' : currentMan > 0 ? currentMan.toLocaleString() : ''

  const cfg =
    (questionKey && QUESTION_AMOUNT_PRESETS[questionKey]) || DEFAULT_PRESET_CONFIG

  const setMan = (nextMan: number) => {
    if (nextMan <= 0) {
      onChange('0')
    } else {
      onChange(String(nextMan * 10000))
    }
  }

  const koreanReadout = hasExplicitZero ? '0원 (해당 없음)' : formatKoreanManReadout(currentMan)

  return (
    <div className="space-y-2.5">
      {/* 1) 원탭 금액 선택 버튼 그리드 (타이핑 없이 클릭만으로 즉시 입력) */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {cfg.presetsMan.map((preset) => {
          const isSelected =
            preset.man === 0 ? hasExplicitZero : !hasExplicitZero && currentMan === preset.man
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => setMan(preset.man)}
              className={cn(
                'py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold tabular-nums transition-all cursor-pointer border active:scale-[0.97]',
                isSelected
                  ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                  : 'bg-[#161820]/90 text-[#E2E8F0] border-white/12 hover:border-[#F59E0B]/50 hover:text-white'
              )}
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      {/* 2) 금액 표시 & 직접 입력 필드 (전체 클릭 시 입력 포커스) */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex items-center justify-between gap-3 bg-[#161820]/85 backdrop-blur-sm border border-white/12 focus-within:border-[#F59E0B] focus-within:ring-1 focus-within:ring-[#F59E0B]/30 rounded-xl px-4 py-3 sm:px-5 sm:py-3.5 transition-all cursor-text"
      >
        <span className="text-xs font-semibold text-[#9CA3AF] shrink-0 tabular-nums">
          {koreanReadout || '위 버튼 클릭 또는 직접 입력'}
        </span>
        <div className="flex items-baseline gap-2 min-w-0 flex-1 justify-end">
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            className="w-full max-w-[160px] text-xl sm:text-2xl font-extrabold text-right text-white bg-transparent border-0 outline-none placeholder:text-white/25 tabular-nums"
            placeholder={placeholder}
            value={formatted}
            onChange={(e) => {
              const inputRaw = e.target.value.replace(/[^0-9]/g, '')
              if (!inputRaw) {
                onChange('')
              } else if (inputRaw === '0') {
                onChange('0')
              } else {
                onChange(String(Number(inputRaw) * 10000))
              }
            }}
          />
          <span className="text-sm sm:text-base text-[#F59E0B] font-bold shrink-0">{unit}</span>
        </div>
      </div>

      {/* 3) 세부 금액 더하기 칩 (+1,000만 / +500만 / 초기화) + 원탭 다음 이동 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {cfg.incrementsMan.map((inc) => (
            <button
              key={inc.label}
              type="button"
              onClick={() => setMan(currentMan + inc.man)}
              className="px-2.5 py-1.5 rounded-lg bg-white/7 hover:bg-white/12 border border-white/10 text-[11px] sm:text-xs font-semibold text-[#CBD5E1] hover:text-white tabular-nums transition-colors cursor-pointer active:scale-[0.97]"
            >
              {inc.label}
            </button>
          ))}
          {(currentMan > 0 || hasExplicitZero) && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] sm:text-xs font-medium text-[#9CA3AF] hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
              초기화
            </button>
          )}
        </div>

        {(currentMan > 0 || hasExplicitZero) && onConfirmNext && hasNext && (
          <button
            type="button"
            onClick={onConfirmNext}
            className="px-3.5 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs font-extrabold inline-flex items-center gap-1 transition-all cursor-pointer active:scale-[0.98]"
          >
            다음 질문
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  )
}
