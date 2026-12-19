'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  MapPin,
  Store,
  Clock,
  Coins,
  Ruler,
  Loader2,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  Check,
} from 'lucide-react'
import { STORE_PYEONG_OPTIONS } from '@/lib/user-matching'
import { trackFunnelEvent } from '@/lib/analytics'

export const REGION_OPTIONS = [
  '서울',
  '경기',
  '인천',
  '부산',
  '대구',
  '대전',
  '광주',
  '울산',
  '세종',
  '강원',
  '충북',
  '충남',
  '전북',
  '전남',
  '경북',
  '경남',
  '제주',
] as const

export const INDUSTRY_OPTIONS = [
  { value: '커피·디저트', label: '커피 · 디저트' },
  { value: '치킨·주점', label: '치킨 · 호프' },
  { value: '한식·분식', label: '한식 · 분식' },
  { value: '패스트푸드·피자', label: '버거 · 피자' },
  { value: '편의점·소매', label: '편의점 · 소매' },
  { value: '무인·서비스', label: '무인 · 서비스' },
] as const

export const CAPITAL_OPTIONS = [
  { value: 40_000_000, label: '5천만 이하' },
  { value: 75_000_000, label: '5천~1억' },
  { value: 150_000_000, label: '1~2억' },
  { value: 250_000_000, label: '2억 이상' },
] as const

export const TIMELINE_OPTIONS = [
  { value: 'within_2m', label: '1~2개월 내' },
  { value: 'within_6m', label: '3~6개월 내' },
  { value: 'after_6m', label: '6개월 이후' },
  { value: 'transfer', label: '양도양수·전환' },
] as const

export interface FounderConditionInitial {
  target_regions?: string[]
  target_region?: string
  target_industries?: string[]
  target_industry?: string
  own_capital?: number
  use_loan?: string
  open_timeline?: string
  store_pyeong_band?: string
  store_status?: string
  marketing_opt_in?: boolean
}

interface Props {
  initialValues?: FounderConditionInitial | null
  submitLabel?: string
  onSaved: () => void
  onDismiss?: () => void
  dismissLabel?: string
}

function parseInitialArray(arr: unknown, strVal: unknown, validSet: readonly string[]): string[] {
  if (Array.isArray(arr)) {
    const cleaned = arr.map((x) => String(x)).filter((x) => validSet.includes(x))
    if (cleaned.length > 0) return cleaned.slice(0, 3)
  }
  const s = String(strVal ?? '')
  if (s) {
    const matched = validSet.filter((opt) => s.includes(opt))
    if (matched.length > 0) return matched.slice(0, 3)
  }
  return []
}

export default function FounderConditionForm({
  initialValues,
  submitLabel = '저장하고 무료 기능 전체 열기',
  onSaved,
  onDismiss,
  dismissLabel = '나중에 입력하기',
}: Props) {
  const [selectedRegions, setSelectedRegions] = useState<string[]>(() =>
    parseInitialArray(initialValues?.target_regions, initialValues?.target_region, REGION_OPTIONS)
  )
  const [sigunguText, setSigunguText] = useState('')
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>(() =>
    parseInitialArray(
      initialValues?.target_industries,
      initialValues?.target_industry,
      INDUSTRY_OPTIONS.map((o) => o.value)
    )
  )
  const [ownCapital, setOwnCapital] = useState<number>(() => {
    const cap = Number(initialValues?.own_capital ?? 0)
    return cap > 0 ? cap : 0
  })
  const [timeline, setTimeline] = useState(() => String(initialValues?.open_timeline ?? ''))
  const [storePyeongBand, setStorePyeongBand] = useState(() =>
    String(initialValues?.store_pyeong_band ?? '')
  )
  const [marketingOptIn, setMarketingOptIn] = useState(Boolean(initialValues?.marketing_opt_in))
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{
    regions?: string
    industries?: string
    capital?: string
    timeline?: string
  }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)

  const toggleMulti = (current: string[], value: string, max: number): string[] => {
    if (current.includes(value)) {
      return current.filter((x) => x !== value)
    }
    if (current.length >= max) {
      return [...current.slice(1), value]
    }
    return [...current, value]
  }

  const handleSave = async () => {
    const nextErrors: {
      regions?: string
      industries?: string
      capital?: string
      timeline?: string
    } = {}
    if (selectedRegions.length === 0) {
      nextErrors.regions = '창업 희망 지역을 최소 1개 선택해 주세요.'
    }
    if (selectedIndustries.length === 0) {
      nextErrors.industries = '관심 업종을 최소 1개 선택해 주세요.'
    }
    if (ownCapital <= 0) {
      nextErrors.capital = '가용 자기자본 구간을 선택해 주세요.'
    }
    if (!timeline) {
      nextErrors.timeline = '예상 오픈 시기를 선택해 주세요.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setSubmitError('필수 입력 항목(*)을 모두 선택해 주세요.')
      return
    }

    setFieldErrors({})
    setSubmitError(null)
    setSaving(true)
    const regionsJoined = selectedRegions.join(', ')
    const combinedRegion = sigunguText.trim()
      ? `${regionsJoined} ${sigunguText.trim()}`
      : regionsJoined
    const industriesJoined = selectedIndustries.join(', ')

    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferences: {
            target_region: combinedRegion,
            target_regions: selectedRegions,
            target_industry: industriesJoined,
            target_industries: selectedIndustries,
            own_capital: ownCapital,
            open_timeline: timeline,
            ...(storePyeongBand ? { store_pyeong_band: storePyeongBand } : {}),
            marketing_opt_in: marketingOptIn,
            onboarding_done: true,
          },
        }),
      })
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string }
        setSubmitError(
          res.status === 401
            ? '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.'
            : errData.error || `저장에 실패했습니다. (HTTP ${res.status})`
        )
        return
      }
      trackFunnelEvent('condition_complete', {
        category: industriesJoined,
        channel: combinedRegion,
      })
      onSaved()
    } catch {
      setSubmitError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-2.5 text-[11px] sm:text-xs text-emerald-200/90 leading-relaxed break-keep">
        <ShieldCheck size={15} className="text-emerald-400 shrink-0 mt-0.5" />
        <span>
          <strong className="text-white">왜 입력하나요?</strong> 맞춤 계약 검증·정책자금 매칭에만 활용되며{' '}
          <strong className="text-white">프랜차이즈 가맹본부에는 절대 제공되지 않습니다.</strong> (연락처 입력 불필요)
        </span>
      </div>
      <div className="space-y-4">
        {/* 1. 창업 희망 지역 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5">
              <MapPin size={13} className="text-[#F59E0B]" />
              1. 창업 희망 지역 <span className="text-[#F59E0B]">*</span>
            </label>
            <span className="text-[11px] text-[#9CA3AF]">최대 3개 ({selectedRegions.length}/3)</span>
          </div>
          <div className="flex flex-wrap gap-2 mb-2">
            {REGION_OPTIONS.map((r) => {
              const active = selectedRegions.includes(r)
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    const next = toggleMulti(selectedRegions, r, 3)
                    setSelectedRegions(next)
                    if (next.length > 0) {
                      setFieldErrors((prev) => ({ ...prev, regions: undefined }))
                    }
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    active
                      ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                  }`}
                >
                  {active && <Check size={12} strokeWidth={3} />}
                  {r}
                </button>
              )
            })}
          </div>
          <input
            type="text"
            value={sigunguText}
            onChange={(e) => setSigunguText(e.target.value)}
            placeholder="세부 시·군·구 입력 (선택 · 예: 마포구, 수원시, 해운대구)"
            className="w-full min-h-[44px] bg-[#0B0C10] border border-white/12 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-xs text-white outline-none placeholder:text-[#6B7280]"
          />
          {fieldErrors.regions && (
            <p className="mt-1.5 text-xs text-rose-300 flex items-center gap-1">
              <AlertCircle size={12} className="shrink-0" />
              {fieldErrors.regions}
            </p>
          )}
        </div>

        {/* 2. 관심 업종 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5">
              <Store size={13} className="text-[#F59E0B]" />
              2. 관심 업종 <span className="text-[#F59E0B]">*</span>
            </label>
            <span className="text-[11px] text-[#9CA3AF]">최대 3개 ({selectedIndustries.length}/3)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {INDUSTRY_OPTIONS.map((opt) => {
              const active = selectedIndustries.includes(opt.value)
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    const next = toggleMulti(selectedIndustries, opt.value, 3)
                    setSelectedIndustries(next)
                    if (next.length > 0) {
                      setFieldErrors((prev) => ({ ...prev, industries: undefined }))
                    }
                  }}
                  className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    active
                      ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                  }`}
                >
                  {active && <Check size={12} strokeWidth={3} />}
                  {opt.label}
                </button>
              )
            })}
          </div>
          {fieldErrors.industries && (
            <p className="mt-1.5 text-xs text-rose-300 flex items-center gap-1">
              <AlertCircle size={12} className="shrink-0" />
              {fieldErrors.industries}
            </p>
          )}
        </div>

        {/* 3. 보유 자기자본 구간 */}
        <div>
          <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <Coins size={13} className="text-[#F59E0B]" />
            3. 가용 자기자본 (대출 제외) <span className="text-[#F59E0B]">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CAPITAL_OPTIONS.map((opt) => {
              const active = ownCapital === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setOwnCapital(opt.value)
                    setFieldErrors((prev) => ({ ...prev, capital: undefined }))
                  }}
                  className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                    active
                      ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                      : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                  }`}
                >
                  {active && <Check size={12} strokeWidth={3} />}
                  {opt.label}
                </button>
              )
            })}
          </div>
          {fieldErrors.capital && (
            <p className="mt-1.5 text-xs text-rose-300 flex items-center gap-1">
              <AlertCircle size={12} className="shrink-0" />
              {fieldErrors.capital}
            </p>
          )}
        </div>

        {/* 4. 예상 오픈 시기 & 5. 매장 규모(평수) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-2">
              <Clock size={13} className="text-[#F59E0B]" />
              4. 예상 오픈 시기 <span className="text-[#F59E0B]">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {TIMELINE_OPTIONS.map((opt) => {
                const active = timeline === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setTimeline(opt.value)
                      setFieldErrors((prev) => ({ ...prev, timeline: undefined }))
                    }}
                    className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                      active
                        ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                        : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                    }`}
                  >
                    {active && <Check size={12} strokeWidth={3} />}
                    {opt.label}
                  </button>
                )
              })}
            </div>
            {fieldErrors.timeline && (
              <p className="mt-1.5 text-xs text-rose-300 flex items-center gap-1">
                <AlertCircle size={12} className="shrink-0" />
                {fieldErrors.timeline}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-2">
              <Ruler size={13} className="text-[#F59E0B]" />
              5. 예상 매장 규모 <span className="text-[#9CA3AF] font-normal">(선택)</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {STORE_PYEONG_OPTIONS.map((opt) => {
                const active = storePyeongBand === opt.value
                const shortLabel = opt.label.split(' (')[0]
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setStorePyeongBand((prev) => (prev === opt.value ? '' : opt.value))
                    }
                    className={`min-h-[44px] py-2 px-2 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                      active
                        ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                        : 'bg-[#0B0C10] text-[#CBD5E1] border-white/12 hover:border-[#F59E0B]/40'
                    }`}
                  >
                    {active && <Check size={11} strokeWidth={3} />}
                    {shortLabel}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* 선택형 혜택·정책자금 안내 수신 동의 (해금 조건과 무관 · 기본 미체크) */}
        <div className="pt-3 mt-1 border-t border-white/12 bg-white/[0.02] rounded-xl p-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#F59E0B] shrink-0"
            />
            <span className="text-xs text-[#CBD5E1] leading-relaxed break-keep">
              <strong className="text-[#9CA3AF]">(선택 · 해금과 무관)</strong> 내 조건에 맞는 정부 지원금 공고·창업 비용 절감 혜택 안내 수신에 동의합니다. 미동의해도 모든 무료 검증 기능은 동일하게 열립니다.{' '}
              <Link href="/privacy" className="underline text-[#9CA3AF] hover:text-white">
                개인정보처리방침
              </Link>
            </span>
          </label>
        </div>
      </div>

      {submitError && (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
          <AlertCircle size={14} className="text-rose-400 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="mt-5 flex flex-col-reverse sm:flex-row items-center gap-2.5">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-semibold text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
          >
            {dismissLabel}
          </button>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="w-full sm:flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : null}
          {submitLabel}
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  )
}
