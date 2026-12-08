'use client'

import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Sparkles, MapPin, Store, Wallet, Clock, X, Loader2, ArrowRight } from 'lucide-react'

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
  const [selectedSido, setSelectedSido] = useState('서울')
  const [sigunguText, setSigunguText] = useState('')
  const [industry, setIndustry] = useState('커피·디저트')
  const [useLoan, setUseLoan] = useState('partial')
  const [timeline, setTimeline] = useState('within_6m')
  const [saving, setSaving] = useState(false)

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
    const combinedRegion = sigunguText.trim()
      ? `${selectedSido} ${sigunguText.trim()}`
      : selectedSido
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferences: {
            target_region: combinedRegion,
            target_industry: industry,
            use_loan: useLoan,
            open_timeline: timeline,
            onboarding_done: true,
          },
        }),
      })
      if (res.ok) {
        markDoneLocally()
        router.refresh()
      }
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg bg-[#13151C] border border-[#F59E0B]/40 rounded-2xl p-5 sm:p-6 shadow-2xl my-auto">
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
              한 번만 선택해 두면 상권 밀집도·정부 지원금·가맹검증 화면이 내 조건 기준으로 자동 세팅됩니다.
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
          {/* 1. 창업 희망 지역 */}
          <div>
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-2">
              <MapPin size={13} className="text-[#F59E0B]" />
              1. 창업 희망 지역
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {REGION_OPTIONS.map((r) => {
                const active = selectedSido === r
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedSido(r)}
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

          {/* 2. 관심 업종 */}
          <div>
            <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-2">
              <Store size={13} className="text-[#F59E0B]" />
              2. 관심 업종
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {INDUSTRY_OPTIONS.map((opt) => {
                const active = industry === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setIndustry(opt.value)}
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

          {/* 3. 대출 계획 & 오픈 시기 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
                <Wallet size={13} className="text-[#F59E0B]" />
                3. 자금·대출 계획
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
                4. 예상 오픈 시기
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
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row items-center gap-2.5">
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
