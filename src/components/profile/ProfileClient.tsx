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
    'w-full border border-white/12 rounded-xl px-4 py-3 text-[#F8FAFC] bg-[#161820] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 focus:outline-none transition-all placeholder:text-[#6B7280]'

  return (
    <div className="space-y-5">
      <div className="bg-[#13151C] p-6 sm:p-7 rounded-2xl border border-white/10 space-y-5">
        <div className="border-l-2 border-[#F59E0B] pl-3.5 py-0.5">
          <p className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
            여기에 창업 자금 정보를 미리 저장해 두면, 새 브랜드를 검증할 때 기본 답변으로 자동 입력됩니다.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-own-capital" className="block text-sm font-semibold text-[#F8FAFC]">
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
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#9CA3AF] font-medium">
              만원
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-use-loan" className="block text-sm font-semibold text-[#F8FAFC]">
            대출 이용 계획
          </label>
          <select
            id="pref-use-loan"
            value={
              preferences.use_loan === 'true'
                ? 'partial'
                : preferences.use_loan === 'false'
                ? 'no'
                : preferences.use_loan || ''
            }
            onChange={(e) => handleChange('use_loan', e.target.value)}
            className={`${inputBase} text-sm font-medium`}
          >
            <option value="">선택 안 함</option>
            <option value="no">대출 없이 자기자본만 사용</option>
            <option value="partial">일부 대출 예정 (초기비용 30% 이하)</option>
            <option value="major">상당 부분 대출 예정 (초기비용 30% 초과)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-monthly-loan" className="block text-sm font-semibold text-[#F8FAFC]">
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
              className={`${inputBase} text-right pr-14 font-semibold tabular-nums disabled:bg-[#0F1117] disabled:text-[#6B7280] disabled:border-white/5`}
              disabled={preferences.use_loan === 'false' || preferences.use_loan === 'no'}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#9CA3AF] font-medium">
              만원
            </span>
          </div>
        </div>
      </div>

      {status && (
        <div
          className={`p-4 rounded-xl text-sm font-medium flex items-center gap-2 border ${
            status.type === 'success'
              ? 'bg-[#F59E0B]/10 text-[#FBBF24] border-[#F59E0B]/30'
              : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
          }`}
        >
          {status.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {status.text}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={isSaving}
        className="w-full font-bold py-3.5 rounded-xl transition-all active:scale-[0.98] text-base flex items-center justify-center gap-2 bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] disabled:bg-[#1E222D] disabled:text-[#6B7280] cursor-pointer"
      >
        <Save size={17} />
        {isSaving ? '저장 중...' : '내 정보 저장하기'}
      </button>
    </div>
  )
}
