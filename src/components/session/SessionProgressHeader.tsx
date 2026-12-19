'use client'

import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { getScoreLevel } from '@/types'

interface SessionProgressHeaderProps {
  backHref?: string
  backLabel: string
  onBackClick?: () => void
  title: string
  subtitle?: string
  rightSlot?: React.ReactNode
  overallPct: number
  answeredCount: number
  totalQuestions: number
  completedCategories: number
  totalCategories?: number
  readinessScore: number
  stepProgress?: {
    current: number
    total: number
  }
}

/**
 * 점검 전 화면(허브 · 영역별 질문 · 리포트) 공통 상단 고정 진행바
 * 스크롤해도 상단에 고정되며, 모바일 375px에서도 잘리지 않도록 배치합니다.
 */
export default function SessionProgressHeader({
  backHref,
  backLabel,
  onBackClick,
  title,
  subtitle,
  rightSlot,
  overallPct,
  answeredCount,
  totalQuestions,
  completedCategories,
  totalCategories = 6,
  readinessScore,
  stepProgress,
}: SessionProgressHeaderProps) {
  const scoreLevel = getScoreLevel(readinessScore)
  const scoreBadgeClass =
    scoreLevel === 'good'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
      : scoreLevel === 'needs_check'
      ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35'
      : 'bg-rose-500/15 text-rose-300 border-rose-500/35'

  return (
    <header className="sticky top-0 z-40 shrink-0 bg-[#0B0C10]/95 backdrop-blur-md border-b border-white/10 print:hidden">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-2.5 pb-2 space-y-2">
        <div className="flex items-center justify-between gap-2 min-h-[36px]">
          {onBackClick ? (
            <button
              type="button"
              onClick={onBackClick}
              className="text-xs sm:text-sm font-medium text-[#CBD5E1] hover:text-white transition-colors inline-flex items-center gap-1 shrink-0 min-h-[36px] -ml-1 px-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft size={15} />
              <span>{backLabel}</span>
            </button>
          ) : (
            <Link
              href={backHref || '/dashboard'}
              className="text-xs sm:text-sm font-medium text-[#CBD5E1] hover:text-white transition-colors inline-flex items-center gap-1 shrink-0 min-h-[36px] -ml-1 px-1 whitespace-nowrap"
            >
              <ArrowLeft size={15} />
              <span>{backLabel}</span>
            </Link>
          )}

          <div className="flex flex-col items-center min-w-0 px-1">
            <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[155px] sm:max-w-[260px]">
              {title}
            </span>
            {subtitle && (
              <span className="text-[11px] font-medium text-[#A8B0BE] truncate max-w-[175px] sm:max-w-[280px]">
                {subtitle}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-extrabold tabular-nums whitespace-nowrap ${scoreBadgeClass}`}
            >
              <ShieldCheck size={12} className="shrink-0" />
              준비도 {readinessScore}점
            </span>
            {rightSlot}
          </div>
        </div>

        {/* 진행률 요약 + 진행바 */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
            {stepProgress ? (
              <span className="text-[#F8FAFC] font-semibold truncate">
                이 영역 <strong className="text-[#F59E0B]">{stepProgress.current}/{stepProgress.total}문항</strong>
                <span className="text-[#A8B0BE] mx-1.5">·</span>
                전체 <strong className="text-white">{overallPct}%</strong>
                <span className="text-[#A8B0BE] hidden sm:inline"> ({answeredCount}/{totalQuestions})</span>
              </span>
            ) : (
              <span className="text-[#F8FAFC] font-semibold truncate">
                전체 진행률 <strong className="text-[#F59E0B]">{overallPct}%</strong>{' '}
                <span className="text-[#A8B0BE]">({answeredCount}/{totalQuestions}문항)</span>
              </span>
            )}
            <span className="text-[#A8B0BE] shrink-0 whitespace-nowrap">
              완료 영역 <strong className="text-white">{completedCategories}/{totalCategories}</strong>
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#F59E0B] rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.min(100, Math.max(2, overallPct))}%` }}
            />
          </div>
        </div>
      </div>
    </header>
  )
}
