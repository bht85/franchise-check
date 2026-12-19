'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Sparkles, Lightbulb, SlidersHorizontal, RotateCcw, X, ArrowRight } from 'lucide-react'
import { useLoginHref } from '@/lib/use-login-href'

interface PersonalizationNoticeProps {
  mode: 'area' | 'grants' | 'tools' | 'compare'
  isLoggedIn: boolean
  isAuthLoading?: boolean
  isPersonalizedActive: boolean
  summaryLabel: string
  loginRedirectPath: string
  onResetToDefault?: () => void
  hideProfileLink?: boolean
}

const UNSET_COPY: Record<
  PersonalizationNoticeProps['mode'],
  { loggedIn: string; loggedOut: string; loggedInCta: string; loggedOutCta: string; ctaHref: string }
> = {
  area: {
    loggedIn: '희망 지역과 업종을 10초만 등록하면, 다음부터 내 후보 동네 상권만 바로 열립니다.',
    loggedOut: '로그인하고 희망 지역·업종을 저장해 두면, 매번 고르지 않아도 내 기준 상권만 바로 확인할 수 있습니다.',
    loggedInCta: '내 조건 등록하기',
    loggedOutCta: '로그인하고 맞춤 설정',
    ctaHref: '/profile',
  },
  grants: {
    loggedIn: '희망 지역과 업종을 10초만 등록하면, 다음부터 내 조건 지원금만 바로 열립니다.',
    loggedOut: '로그인하고 희망 지역·업종을 저장해 두면, 매번 고르지 않아도 내 기준 지원금만 바로 확인할 수 있습니다.',
    loggedInCta: '내 조건 등록하기',
    loggedOutCta: '로그인하고 맞춤 설정',
    ctaHref: '/profile',
  },
  tools: {
    loggedIn: '월세·인건비·보증금 등 내 점포 조건을 입력한 뒤 “내 계산 조건 저장”을 누르면 브랜드만 바꿔가며 실수익을 비교할 수 있습니다.',
    loggedOut: '로그인하고 내 월세·인건비·보증금 조건을 저장해 두면, 브랜드만 바꿔가며 실수익을 바로 비교할 수 있습니다.',
    loggedInCta: '내 정보로 이동',
    loggedOutCta: '로그인하고 저장하기',
    ctaHref: '/profile',
  },
  compare: {
    loggedIn: '고민 중인 브랜드를 담은 뒤 “내 비교함에 저장”을 누르면, 내 비교 조합 기록을 언제든 한 번에 다시 꺼내볼 수 있습니다.',
    loggedOut: '로그인하고 비교 중인 브랜드를 저장해 두면, 내 비교 조합 기록을 언제든 다시 열어볼 수 있습니다.',
    loggedInCta: '내 가맹검증 보기',
    loggedOutCta: '로그인하고 기록 저장',
    ctaHref: '/dashboard',
  },
}

const RESET_LABELS: Record<PersonalizationNoticeProps['mode'], string> = {
  area: '기본 지역 보기',
  grants: '전국 전체 보기',
  tools: '기본 예시로 초기화',
  compare: '기본 조합 보기',
}

export default function PersonalizationNotice({
  mode,
  isLoggedIn,
  isAuthLoading = false,
  isPersonalizedActive,
  summaryLabel,
  loginRedirectPath,
  onResetToDefault,
  hideProfileLink = false,
}: PersonalizationNoticeProps) {
  const [dismissed, setDismissed] = useState(false)
  const loginHref = useLoginHref(loginRedirectPath)

  if (isAuthLoading && !isPersonalizedActive) {
    return (
      <div
        className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] h-[54px] animate-pulse"
        aria-hidden="true"
      />
    )
  }

  if (isPersonalizedActive) {
    return (
      <div className="mb-5 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/20 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Sparkles size={14} />
          </div>
          <p className="text-xs sm:text-sm text-[#F8FAFC] leading-snug break-keep">
            {mode === 'tools' ? (
              <>
                저장해 둔 내 점포 계산 기준(<strong className="text-[#FBBF24]">{summaryLabel}</strong>)을 불러왔습니다.
              </>
            ) : mode === 'compare' ? (
              <>
                <strong className="text-[#FBBF24]">{summaryLabel}</strong> 기준으로 자동 불러왔습니다.
              </>
            ) : (
              <>
                내 창업 조건(<strong className="text-[#FBBF24]">{summaryLabel}</strong>) 기준으로 자동 조회 중입니다.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!hideProfileLink && (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#0B0C10]/70 hover:bg-[#0B0C10] border border-white/15 text-xs font-semibold text-white transition-colors"
            >
              <SlidersHorizontal size={12} className="text-[#F59E0B]" />
              조건 변경
            </Link>
          )}
          {onResetToDefault && (
            <button
              type="button"
              onClick={onResetToDefault}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
            >
              <RotateCcw size={12} />
              {RESET_LABELS[mode]}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (dismissed || isLoggedIn) return null

  const copy = UNSET_COPY[mode]
  const showCtaButton = !isLoggedIn || mode === 'area' || mode === 'grants'

  return (
    <div className="mb-5 rounded-2xl border border-white/12 bg-[#13151C] px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/12 text-[#F59E0B] flex items-center justify-center shrink-0">
          <Lightbulb size={14} />
        </div>
        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-snug break-keep">
          {isLoggedIn ? copy.loggedIn : copy.loggedOut}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {showCtaButton && (
          <Link
            href={isLoggedIn ? copy.ctaHref : loginHref}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-[11px] font-extrabold transition-colors"
          >
            {isLoggedIn ? copy.loggedInCta : copy.loggedOutCta}
            <ArrowRight size={11} />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="알림 닫기"
          className="p-1 text-[#717784] hover:text-white cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
