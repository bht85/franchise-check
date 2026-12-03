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
    <div className="flex items-baseline gap-3 bg-[#161820]/85 backdrop-blur-sm border border-white/12 focus-within:border-[#F59E0B] focus-within:ring-1 focus-within:ring-[#F59E0B]/30 rounded-xl px-4 py-3.5 sm:px-5 sm:py-4 transition-all">
      <input
        type="text"
        inputMode="numeric"
        className="flex-1 min-w-0 text-2xl sm:text-3xl font-extrabold text-right text-white bg-transparent border-0 outline-none placeholder:text-white/25 tabular-nums"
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
      <span className="text-base sm:text-lg text-[#F59E0B] font-bold shrink-0">{unit}</span>
    </div>
  )
}
