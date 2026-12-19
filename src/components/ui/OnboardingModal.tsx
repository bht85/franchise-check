'use client'

import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Sparkles, X } from 'lucide-react'
import FounderConditionForm, {
  type FounderConditionInitial,
} from '@/components/profile/FounderConditionForm'
import { trackFunnelEvent } from '@/lib/analytics'
import { getPublishedPromoEndDate, PROMO_INFO } from '@/lib/operator-info'

const SESSION_DONE_KEY = 'fc_onboarding_checked_v2'

export default function OnboardingModal({ isLoggedIn }: { isLoggedIn: boolean }) {
  const pathname = usePathname()
  const router = useRouter()

  const [open, setOpen] = useState(false)
  const [initialValues, setInitialValues] = useState<FounderConditionInitial | null>(null)

  useEffect(() => {
    if (!isLoggedIn) return
    if (typeof document !== 'undefined' && document.cookie.includes('fc_just_logged_in=1')) {
      document.cookie = 'fc_just_logged_in=; path=/; max-age=0'
      trackFunnelEvent('login_complete', { channel: 'kakao' })
    }
    if (pathname === '/profile' || pathname.startsWith('/admin')) return
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(SESSION_DONE_KEY) === '1') {
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/profile')
        if (!res.ok || cancelled) return
        const data = (await res.json()) as {
          needsOnboarding?: boolean
          preferences?: FounderConditionInitial
        }
        if (!cancelled) {
          if (data.needsOnboarding) {
            setInitialValues(data.preferences ?? null)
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

  const markDoneThisTab = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SESSION_DONE_KEY, '1')
    }
    setOpen(false)
  }

  // "나중에 입력하기"는 현재 탭에서만 닫고 DB에 영구 완료(onboarding_done)를 기록하지 않음
  const handleDismiss = () => {
    markDoneThisTab()
  }

  const handleSaved = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('fc_just_unlocked_toast', '1')
    }
    markDoneThisTab()
    if (pathname === '/dashboard') {
      // 서버 컴포넌트(지원금 맞춤 공고 포함)를 즉시 새 조건으로 갱신
      window.location.reload()
    } else {
      router.refresh()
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
              기간 한정 무료 오픈{getPublishedPromoEndDate() ? ` (${getPublishedPromoEndDate()})` : ''} · 10초 창업 조건 설정
            </span>
            <h2 id="onboarding-title" className="text-lg sm:text-xl font-extrabold text-white break-keep">
              창업 조건 입력 시 기간 한정 계약 검증·AI 스캔 무료
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-1 break-keep">
              희망 지역·업종·자본금·시기를 선택하시면 맞춤 상권·지원금 연결은 물론 59항목(기본 50 + 조건부 9) 계약 검증과 AI 스캔(최대 {PROMO_INFO.maxFreeBrands}개 브랜드 · 일 {PROMO_INFO.dailyAiScanLimit}회)이 무료로 열립니다.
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

        <FounderConditionForm
          initialValues={initialValues}
          submitLabel="저장하고 기간 한정 무료 검증 열기"
          onSaved={handleSaved}
          onDismiss={handleDismiss}
          dismissLabel="둘러보기 (이번 세션만 닫기)"
        />
      </div>
    </div>
  )
}
