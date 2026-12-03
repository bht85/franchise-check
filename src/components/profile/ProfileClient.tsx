'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Save, CheckCircle2, AlertCircle } from 'lucide-react'

interface ProfileClientProps {
  initialPreferences: Record<string, string>
  userId: string
}

export default function ProfileClient({ initialPreferences }: ProfileClientProps) {
  const router = useRouter()
  const [preferences, setPreferences] = useState<Record<string, string>>(initialPreferences)
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleChange = (key: string, value: string) => {
    setPreferences((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    setIsSaving(true)
    setStatus(null)
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
      })
      if (!res.ok) throw new Error('저장 실패')
      setStatus({ type: 'success', text: '기본 설정이 저장되었습니다.' })
      router.refresh()
    } catch {
      setStatus({ type: 'error', text: '저장 중 오류가 발생했습니다. 다시 시도해 주세요.' })
    } finally {
      setIsSaving(false)
    }
  }

  const inputBase =
    'w-full border border-[#CBD5E1] dark:border-[#334155] rounded-xl px-4 py-3 text-[#0F1C2E] dark:text-white bg-white dark:bg-[#0F172A] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 focus:outline-none transition-all placeholder:text-[#94A3B8]'

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] p-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] space-y-5">
        <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
          여기에 창업 자금 정보를 미리 저장해 두면, 새 브랜드를 검증할 때 기본 답변으로 자동 입력됩니다.
        </p>

        <div className="space-y-1.5">
          <label htmlFor="pref-own-capital" className="block text-sm font-semibold text-[#0F1C2E] dark:text-white">
            보유 자금 (만원)
          </label>
          <div className="relative">
            <input
              id="pref-own-capital"
              type="text"
              inputMode="numeric"
              placeholder="예: 5,000"
              value={
                preferences.own_capital
                  ? Number(Math.floor(Number(preferences.own_capital) / 10000)).toLocaleString()
                  : ''
              }
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9]/g, '')
                handleChange('own_capital', raw ? String(Number(raw) * 10000) : '')
              }}
              className={`${inputBase} text-right pr-14 font-semibold tabular-nums`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#64748B] dark:text-[#94A3B8] font-medium">
              만원
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-use-loan" className="block text-sm font-semibold text-[#0F1C2E] dark:text-white">
            대출 이용 여부
          </label>
          <select
            id="pref-use-loan"
            value={preferences.use_loan || ''}
            onChange={(e) => handleChange('use_loan', e.target.value)}
            className={`${inputBase} text-sm font-medium`}
          >
            <option value="">선택 안 함</option>
            <option value="true">대출 이용할 예정</option>
            <option value="false">대출 없이 진행</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-monthly-loan" className="block text-sm font-semibold text-[#0F1C2E] dark:text-white">
            월 대출 상환 가능액 (만원)
          </label>
          <div className="relative">
            <input
              id="pref-monthly-loan"
              type="text"
              inputMode="numeric"
              placeholder="예: 100"
              value={
                preferences.monthly_loan_payment
                  ? Number(Math.floor(Number(preferences.monthly_loan_payment) / 10000)).toLocaleString()
                  : ''
              }
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9]/g, '')
                handleChange('monthly_loan_payment', raw ? String(Number(raw) * 10000) : '')
              }}
              className={`${inputBase} text-right pr-14 font-semibold tabular-nums disabled:bg-[#F1F4F8] dark:disabled:bg-[#182234] disabled:text-[#94A3B8]`}
              disabled={preferences.use_loan === 'false'}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#64748B] dark:text-[#94A3B8] font-medium">
              만원
            </span>
          </div>
        </div>
      </div>

      {status && (
        <div
          className={`p-4 rounded-xl text-sm font-medium flex items-center gap-2 border ${
            status.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#047857] dark:text-[#34D399] border-[#A7F3D0] dark:border-emerald-900'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900'
          }`}
        >
          {status.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {status.text}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={isSaving}
        className="w-full font-semibold py-3.5 rounded-xl transition-all active:scale-[0.98] text-base flex items-center justify-center gap-2 bg-[#0F1C2E] dark:bg-[#059669] text-white hover:bg-[#1A2C47] dark:hover:bg-[#047857] disabled:bg-[#CBD5E1] dark:disabled:bg-[#1E293B] disabled:text-[#64748B] cursor-pointer"
      >
        <Save size={17} />
        {isSaving ? '저장 중...' : '내 정보 저장하기'}
      </button>
    </div>
  )
}
