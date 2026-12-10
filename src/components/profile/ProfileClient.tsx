'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Save, CheckCircle2, AlertCircle } from 'lucide-react'
import { STORE_PYEONG_OPTIONS, STORE_STATUS_OPTIONS } from '@/lib/user-matching'

interface ProfileClientProps {
  initialPreferences: Record<string, unknown>
  userId: string
}

const INDUSTRY_OPTIONS = [
  { value: '커피·디저트', label: '커피 · 카페 · 디저트' },
  { value: '치킨·주점', label: '치킨 · 호프 · 주점' },
  { value: '한식·분식', label: '한식 · 분식 · 고기집' },
  { value: '패스트푸드·피자', label: '패스트푸드 · 버거 · 피자' },
  { value: '편의점·소매', label: '편의점 · 소매' },
  { value: '무인·서비스', label: '무인매장 · 서비스 · 교육' },
] as const

export default function ProfileClient({ initialPreferences }: ProfileClientProps) {
  const router = useRouter()
  const [preferences, setPreferences] = useState<Record<string, unknown>>(initialPreferences)
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleChange = (key: string, value: unknown) => {
    setPreferences((prev) => ({ ...prev, [key]: value }))
  }

  const selectedIndustries: string[] = Array.isArray(preferences.target_industries)
    ? (preferences.target_industries as unknown[]).map((x) => String(x)).filter(Boolean)
    : String(preferences.target_industry ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)

  const toggleIndustry = (value: string) => {
    const exists = selectedIndustries.includes(value)
    const next = exists
      ? selectedIndustries.filter((x) => x !== value)
      : selectedIndustries.length >= 3
      ? [...selectedIndustries.slice(1), value]
      : [...selectedIndustries, value]
    setPreferences((prev) => ({
      ...prev,
      target_industries: next,
      target_industry: next.join(', '),
    }))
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
      setStatus({ type: 'success', text: '창업 조건 및 수신 설정이 안전하게 저장되었습니다.' })
      router.refresh()
    } catch {
      setStatus({ type: 'error', text: '저장 중 오류가 발생했습니다. 다시 시도해 주세요.' })
    } finally {
      setIsSaving(false)
    }
  }

  const inputBase =
    'w-full border border-white/12 rounded-xl px-4 py-3 text-[#F8FAFC] bg-[#161820] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 focus:outline-none transition-all placeholder:text-[#6B7280]'

  const ownCapRaw = Number(preferences.own_capital || 0)
  const monthlyLoanRaw = Number(preferences.monthly_loan_payment || 0)
  const loanStr = String(preferences.use_loan ?? '')
  const marketingOptIn =
    preferences.marketing_opt_in === true || preferences.marketing_opt_in === 'true'

  return (
    <div className="space-y-5">
      <div className="bg-[#13151C] p-6 sm:p-7 rounded-2xl border border-white/10 space-y-5">
        <div className="border-l-2 border-[#F59E0B] pl-3.5 py-0.5">
          <p className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
            창업 예산과 희망 지역·시기를 저장해 두면, 새 브랜드를 검증할 때마다 내 자본 기준이 자동으로 입력됩니다.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="block text-sm font-semibold text-[#F8FAFC]">관심 업종 (최대 3개)</span>
              <span className="text-[11px] text-[#9CA3AF]">{selectedIndustries.length}/3 선택</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {INDUSTRY_OPTIONS.map((opt) => {
                const active = selectedIndustries.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleIndustry(opt.value)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60 font-bold'
                        : 'bg-[#161820] text-[#CBD5E1] border-white/10 hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-open-timeline" className="block text-sm font-semibold text-[#F8FAFC]">
              예상 오픈 · 계약 시기
            </label>
            <select
              id="pref-open-timeline"
              value={String(preferences.open_timeline ?? '')}
              onChange={(e) => handleChange('open_timeline', e.target.value)}
              className={`${inputBase} text-sm font-medium`}
            >
              <option value="">선택 안 함</option>
              <option value="within_2m">1~2개월 내 계약 검토 중</option>
              <option value="within_6m">3~6개월 내 창업 준비 중</option>
              <option value="after_6m">6개월 이후 · 사전 정보 수집</option>
              <option value="transfer">기존 매장 양도양수 · 업종 전환</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-store-pyeong" className="block text-sm font-semibold text-[#F8FAFC]">
              예상 매장 규모 (평수)
            </label>
            <select
              id="pref-store-pyeong"
              value={String(preferences.store_pyeong_band ?? '')}
              onChange={(e) => handleChange('store_pyeong_band', e.target.value)}
              className={`${inputBase} text-sm font-medium`}
            >
              <option value="">선택 안 함</option>
              {STORE_PYEONG_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-store-status" className="block text-sm font-semibold text-[#F8FAFC]">
              점포 준비 · 계약 상태
            </label>
            <select
              id="pref-store-status"
              value={String(preferences.store_status ?? '')}
              onChange={(e) => handleChange('store_status', e.target.value)}
              className={`${inputBase} text-sm font-medium`}
            >
              <option value="">선택 안 함</option>
              {STORE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-target-region" className="block text-sm font-semibold text-[#F8FAFC]">
            창업 희망 지역 (선택)
          </label>
          <input
            id="pref-target-region"
            type="text"
            placeholder="예: 서울 마포구, 경기 수원시, 부산 해운대구"
            value={String(preferences.target_region ?? '')}
            onChange={(e) => handleChange('target_region', e.target.value)}
            className={`${inputBase} text-sm font-medium`}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-own-capital" className="block text-sm font-semibold text-[#F8FAFC]">
            보유 자기자본 (만원)
          </label>
          <div className="relative">
            <input
              id="pref-own-capital"
              type="text"
              inputMode="numeric"
              placeholder="예: 7,000"
              value={ownCapRaw > 0 ? Math.floor(ownCapRaw / 10000).toLocaleString() : ''}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-use-loan" className="block text-sm font-semibold text-[#F8FAFC]">
              대출 이용 계획
            </label>
            <select
              id="pref-use-loan"
              value={
                loanStr === 'true' ? 'partial' : loanStr === 'false' ? 'no' : loanStr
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
                value={monthlyLoanRaw > 0 ? Math.floor(monthlyLoanRaw / 10000).toLocaleString() : ''}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '')
                  handleChange('monthly_loan_payment', raw ? String(Number(raw) * 10000) : '')
                }}
                className={`${inputBase} text-right pr-14 font-semibold tabular-nums disabled:bg-[#0F1117] disabled:text-[#6B7280] disabled:border-white/5`}
                disabled={loanStr === 'false' || loanStr === 'no'}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#9CA3AF] font-medium">
                만원
              </span>
            </div>
          </div>
        </div>

        {/* 개인정보보호법 준수 선택형 맞춤 혜택 동의 (기본 미체크) */}
        <div className="pt-4 border-t border-white/10">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => handleChange('marketing_opt_in', e.target.checked)}
              className="mt-1 accent-[#F59E0B]"
            />
            <span className="text-xs text-[#CBD5E1] leading-relaxed break-keep">
              <strong className="text-[#F59E0B]">[선택]</strong> 내 자본·업종 조건에 맞는 소상공인 정책자금 공고 및 창업 비용 절감 혜택 안내 수신에 동의합니다. 동의하지 않으셔도 기본 무료 브랜드 검증을 동일하게 이용하실 수 있으며 언제든 철회 가능합니다.{' '}
              <Link href="/privacy" className="underline text-[#9CA3AF] hover:text-white">
                개인정보처리방침 보기
              </Link>
            </span>
          </label>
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
        {isSaving ? '저장 중...' : '내 창업 조건 저장하기'}
      </button>
    </div>
  )
}
