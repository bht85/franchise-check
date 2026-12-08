'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Sparkles, Lightbulb, SlidersHorizontal, RotateCcw, X, ArrowRight } from 'lucide-react'

interface PersonalizationNoticeProps {
  mode: 'area' | 'grants'
  isLoggedIn: boolean
  isPersonalizedActive: boolean
  summaryLabel: string
  loginRedirectPath: string
  onResetToDefault?: () => void
}

export default function PersonalizationNotice({
  mode,
  isLoggedIn,
  isPersonalizedActive,
  summaryLabel,
  loginRedirectPath,
  onResetToDefault,
}: PersonalizationNoticeProps) {
  const [dismissed, setDismissed] = useState(false)

  if (isPersonalizedActive) {
    return (
      <div className="mb-5 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/20 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Sparkles size={14} />
          </div>
          <p className="text-xs sm:text-sm text-[#F8FAFC] leading-snug break-keep">
            내 창업 조건(<strong className="text-[#FBBF24]">{summaryLabel}</strong>) 기준으로 자동 조회 중입니다.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/profile"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B0C10]/70 hover:bg-[#0B0C10] border border-white/15 text-[11px] font-semibold text-white transition-colors"
          >
            <SlidersHorizontal size={11} className="text-[#F59E0B]" />
            조건 변경
          </Link>
          {onResetToDefault && (
            <button
              type="button"
              onClick={onResetToDefault}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
              {mode === 'grants' ? '전국 전체 보기' : '기본 지역 보기'}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (dismissed) return null

  return (
    <div className="mb-5 rounded-2xl border border-white/12 bg-[#13151C] px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/12 text-[#F59E0B] flex items-center justify-center shrink-0">
          <Lightbulb size={14} />
        </div>
        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-snug break-keep">
          {isLoggedIn ? (
            <>
              희망 지역과 업종을 10초만 등록하면, 다음부터{' '}
              <strong className="text-white">
                {mode === 'area' ? '내 후보 동네 상권' : '내 조건 맞춤 지원금'}
              </strong>
              만 바로 열립니다.
            </>
          ) : (
            <>
              로그인하고 희망 지역·업종을 저장해 두면, 매번 고르지 않아도{' '}
              <strong className="text-white">
                {mode === 'area' ? '내 기준 상권' : '내 기준 지원금'}
              </strong>
              만 바로 확인할 수 있습니다.
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          href={isLoggedIn ? '/profile' : `/login?redirect_to=${encodeURIComponent(loginRedirectPath)}`}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-[11px] font-extrabold transition-colors"
        >
          {isLoggedIn ? '내 조건 등록하기' : '로그인하고 맞춤 설정'}
          <ArrowRight size={11} />
        </Link>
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
