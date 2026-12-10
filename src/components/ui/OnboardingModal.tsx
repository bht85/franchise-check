'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Sparkles,
  MapPin,
  Store,
  Wallet,
  Clock,
  Coins,
  Ruler,
  X,
  Loader2,
  ArrowRight,
  AlertCircle,
} from 'lucide-react'
import { STORE_PYEONG_OPTIONS, STORE_STATUS_OPTIONS } from '@/lib/user-matching'

const REGION_OPTIONS = [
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

const INDUSTRY_OPTIONS = [
  { value: '커피·디저트', label: '커피 · 디저트' },
  { value: '치킨·주점', label: '치킨 · 호프' },
  { value: '한식·분식', label: '한식 · 분식' },
  { value: '패스트푸드·피자', label: '버거 · 피자' },
  { value: '편의점·소매', label: '편의점 · 소매' },
  { value: '무인·서비스', label: '무인 · 서비스' },
] as const

const CAPITAL_OPTIONS = [
  { value: 40_000_000, label: '5천만 이하' },
  { value: 75_000_000, label: '5천~1억' },
  { value: 150_000_000, label: '1~2억' },
  { value: 250_000_000, label: '2억 이상' },
] as const

const LOAN_OPTIONS = [
  { value: 'no', label: '자기자본 위주' },
  { value: 'partial', label: '일부 대출 활용' },
  { value: 'major', label: '대출 비중 높음' },
] as const

const TIMELINE_OPTIONS = [
  { value: 'within_2m', label: '1~2개월 내' },
  { value: 'within_6m', label: '3~6개월 내' },
  { value: 'after_6m', label: '6개월 이후' },
  { value: 'transfer', label: '양도양수·전환' },
] as const

const SESSION_DONE_KEY = 'fc_onboarding_checked_v1'

export default function OnboardingModal({ isLoggedIn }: { isLoggedIn: boolean }) {
  const pathname = usePathname()
  const router = useRouter()

  const [open, setOpen] = useState(false)
  const [selectedRegions, setSelectedRegions] = useState<string[]>(['서울'])
  const [sigunguText, setSigunguText] = useState('')
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>(['커피·디저트'])
  const [ownCapital, setOwnCapital] = useState<number>(75_000_000)
  const [useLoan, setUseLoan] = useState('partial')
  const [timeline, setTimeline] = useState('within_6m')
  const [storePyeongBand, setStorePyeongBand] = useState('10_to_20')
  const [storeStatus, setStoreStatus] = useState('searching_spot')
  const [marketingOptIn, setMarketingOptIn] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!isLoggedIn) return
    if (pathname === '/profile' || pathname.startsWith('/admin')) return
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(SESSION_DONE_KEY) === '1') {
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/profile')
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { needsOnboarding?: boolean }
        if (!cancelled) {
          if (data.needsOnboarding) {
            setOpen(true)
          } else if (typeof window !== 'undefined') {
            window.sessionStorage.setItem(SESSION_DONE_KEY, '1')
          }
        }
      } catch {
        // 무시
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isLoggedIn, pathname])

  const toggleMulti = (current: string[], value: string, max: number): string[] => {
    if (current.includes(value)) {
      return current.length > 1 ? current.filter((x) => x !== value) : current
    }
    if (current.length >= max) {
      return [...current.slice(1), value]
    }
    return [...current, value]
  }

  const markDoneLocally = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SESSION_DONE_KEY, '1')
    }
    setOpen(false)
  }

  const handleDismiss = async () => {
    markDoneLocally()
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: { onboarding_done: true } }),
      })
    } catch {
      // 무시
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setErrorMsg(null)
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
            use_loan: useLoan,
            open_timeline: timeline,
            store_pyeong_band: storePyeongBand,
            store_status: storeStatus,
            marketing_opt_in: marketingOptIn,
            onboarding_done: true,
          },
        }),
      })
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string }
        setErrorMsg(
          res.status === 401
            ? '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.'
            : errData.error || `저장에 실패했습니다. (HTTP ${res.status})`
        )
        return
      }
      markDoneLocally()
      router.refresh()
    } catch {
      setErrorMsg('네트워크 연결을 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg bg-[#13151C] border border-[#F59E0B]/40 rounded-2xl p-5 sm:p-6 shadow-2xl my-auto max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#F59E0B] bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-2.5 py-0.5 rounded-full mb-2">
              <Sparkles size={11} />
              첫 로그인 10초 맞춤 설정
            </span>
            <h2 id="onboarding-title" className="text-lg sm:text-xl font-extrabold text-white break-keep">
              내 조건에 맞는 상권과 지원금만 바로 보여드릴게요
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
              지역·업종은 최대 3개까지 중복 선택할 수 있습니다. 저장 후 바로 맞춤 화면으로 반영됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="닫기"
            className="text-[#717784] hover:text-white p-1 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          {/* 1. 창업 희망 지역 (중복 선택 최대 3개) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5">
                <MapPin size={13} className="text-[#F59E0B]" />
                1. 창업 희망 지역
              </label>
              <span className="text-[11px] text-[#9CA3AF]">중복 선택 가능 ({selectedRegions.length}/3)</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {REGION_OPTIONS.map((r) => {
                const active = selectedRegions.includes(r)
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRegions((prev) => toggleMulti(prev, r, 3))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F59E0B] text-[#0B0C10] border-[#F59E0B] font-bold'
                        : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-[#F59E0B]/40'
                    }`}
                  >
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
              className="w-full bg-[#0B0C10] border border-white/12 focus:border-[#F59E0B] rounded-xl px-3.5 py-2 text-xs text-white outline-none placeholder:text-[#6B7280]"
            />
          </div>

          {/* 2. 관심 업종 (중복 선택 최대 3개) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5">
                <Store size={13} className="text-[#F59E0B]" />
                2. 관심 업종
              </label>
              <span className="text-[11px] text-[#9CA3AF]">중복 선택 가능 ({selectedIndustries.length}/3)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {INDUSTRY_OPTIONS.map((opt) => {
                const active = selectedIndustries.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedIndustries((prev) => toggleMulti(prev, opt.value, 3))}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60 font-bold'
                        : 'bg-[#0B0C10] text-[#CBD5E1] border-white/10 hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 3. 보유 자기자본 구간 */}
          <div>
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-2">
              <Coins size={13} className="text-[#F59E0B]" />
              3. 가용 자기자본 (대출 제외)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CAPITAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setOwnCapital(opt.value)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    ownCapital === opt.value
                      ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60 font-bold'
                      : 'bg-[#0B0C10] text-[#9CA3AF] border-white/10 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. 대출 계획 & 오픈 시기 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
                <Wallet size={13} className="text-[#F59E0B]" />
                4. 자금·대출 계획
              </label>
              <div className="flex flex-col gap-1">
                {LOAN_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setUseLoan(opt.value)}
                    className={`py-1.5 px-3 rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer ${
                      useLoan === opt.value
                        ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60'
                        : 'bg-[#0B0C10] text-[#9CA3AF] border-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
                <Clock size={13} className="text-[#F59E0B]" />
                5. 예상 오픈 시기
              </label>
              <div className="grid grid-cols-2 gap-1">
                {TIMELINE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTimeline(opt.value)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      timeline === opt.value
                        ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60'
                        : 'bg-[#0B0C10] text-[#9CA3AF] border-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 6. 예상 매장 규모 & 점포 확보 여부 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
                <Ruler size={13} className="text-[#F59E0B]" />
                6. 예상 매장 규모 (평수)
              </label>
              <div className="grid grid-cols-2 gap-1">
                {STORE_PYEONG_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStorePyeongBand(opt.value)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      storePyeongBand === opt.value
                        ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60'
                        : 'bg-[#0B0C10] text-[#9CA3AF] border-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
                <Store size={13} className="text-[#F59E0B]" />
                7. 점포 준비 상태
              </label>
              <div className="grid grid-cols-2 gap-1">
                {STORE_STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStoreStatus(opt.value)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      storeStatus === opt.value
                        ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/60'
                        : 'bg-[#0B0C10] text-[#9CA3AF] border-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 선택형 혜택·정책자금 안내 수신 동의 (기본 미체크) */}
          <div className="pt-2 border-t border-white/10">
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="mt-0.5 accent-[#F59E0B]"
              />
              <span className="text-[11px] text-[#CBD5E1] leading-relaxed break-keep">
                <strong className="text-[#F59E0B]">[선택]</strong> 내 조건에 맞는 정부 지원금 공고·창업 비용 절감 혜택 안내 수신에 동의합니다. (미동의 시에도 무료 이용 동일 ·{' '}
                <Link href="/privacy" className="underline text-[#9CA3AF] hover:text-white">
                  개인정보처리방침
                </Link>
                )
              </span>
            </label>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle size={14} className="text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse sm:flex-row items-center gap-2.5">
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-semibold text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
          >
            나중에 설정하기
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : null}
            저장하고 맞춤 화면 보기
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
