'use client'

interface AmountFieldProps {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  unit?: string
}

export function AmountField({ value, onChange, placeholder = '0', unit = '만원' }: AmountFieldProps) {
  const rawValue = value ? Number(value.replace(/[^0-9]/g, '')) : 0
  const displayValue = rawValue > 0 ? String(Math.floor(rawValue / 10000)) : ''
  const formatted = displayValue ? Number(displayValue).toLocaleString() : ''

  return (
    <div className="flex items-baseline gap-2.5 sm:gap-3.5 border-b-2 border-[#CBD5E1] dark:border-[#334155] focus-within:border-[#059669] transition-colors pb-3">
      <input
        type="text"
        inputMode="numeric"
        className="flex-1 min-w-0 text-2xl sm:text-3xl font-bold text-right text-[#0F1C2E] dark:text-white bg-transparent border-0 outline-none placeholder:text-[#94A3B8] tabular-nums"
        placeholder={placeholder}
        value={formatted}
        onChange={(e) => {
          const inputRaw = e.target.value.replace(/[^0-9]/g, '')
          if (!inputRaw) {
            onChange('')
          } else {
            const calculated = Number(inputRaw) * 10000
            onChange(String(calculated))
          }
        }}
      />
      <span className="text-lg sm:text-xl text-[#475569] dark:text-[#94A3B8] font-semibold shrink-0">
        {unit}
      </span>
    </div>
  )
}
