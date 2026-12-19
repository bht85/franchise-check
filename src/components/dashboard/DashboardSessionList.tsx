'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Clock, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getScoreLevel, SCORE_LEVEL_CONFIG, type ScoreLevel } from '@/types'

export interface DashboardSessionItem {
  id: string
  brandName: string
  hqName: string
  isCompleted: boolean
  isPremium: boolean
  completionPct: number
  score?: number
  updatedAt: string
}

const SCORE_TONE: Record<ScoreLevel, { box: string; badge: string; label: string }> = {
  good: {
    box: 'bg-emerald-500/10 border-emerald-500/25',
    badge: 'bg-emerald-500/20 text-emerald-300',
    label: 'text-emerald-300',
  },
  needs_check: {
    box: 'bg-amber-500/10 border-amber-500/25',
    badge: 'bg-amber-500/20 text-[#FBBF24]',
    label: 'text-[#F59E0B]',
  },
  caution: {
    box: 'bg-orange-500/10 border-orange-500/25',
    badge: 'bg-orange-500/20 text-orange-300',
    label: 'text-orange-300',
  },
  very_high_risk: {
    box: 'bg-rose-500/10 border-rose-500/25',
    badge: 'bg-rose-500/20 text-rose-300',
    label: 'text-rose-300',
  },
}

const MOBILE_INITIAL_LIMIT = 3

export default function DashboardSessionList({ items }: { items: DashboardSessionItem[] }) {
  const [showAllMobile, setShowAllMobile] = useState(false)
  const hiddenMobileCount = Math.max(0, items.length - MOBILE_INITIAL_LIMIT)

  return (
    <div className="space-y-3 sm:space-y-4">
      {items.map((session, index) => {
        const level = session.score !== undefined ? getScoreLevel(session.score) : null
        const scoreCfg = level ? SCORE_LEVEL_CONFIG[level] : null
        const tone = level ? SCORE_TONE[level] : null
        const hideOnMobile = !showAllMobile && index >= MOBILE_INITIAL_LIMIT

        return (
          <Link
            key={session.id}
            href={session.isCompleted ? `/session/${session.id}/report` : `/session/${session.id}`}
            className={cn(
              'bg-[#13151C] rounded-2xl border border-white/10 p-4 sm:p-6 hover:border-[#F59E0B]/50 transition-all group',
              hideOnMobile ? 'hidden md:block' : 'block'
            )}
          >
            <div className="flex justify-between items-start gap-3 mb-3 sm:mb-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-black text-[#F59E0B] tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="text-base sm:text-xl font-bold text-white group-hover:text-[#F59E0B] transition-colors truncate">
                    {session.brandName}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#9CA3AF] mt-0.5 truncate pl-6 sm:pl-7">
                  {session.hqName}
                </p>
              </div>
              <span
                className={cn(
                  'text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1 rounded-full border shrink-0',
                  session.isCompleted
                    ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                    : 'bg-white/6 text-[#CBD5E1] border-white/12'
                )}
              >
                {session.isCompleted ? '완료됨' : '진행 중'}
              </span>
            </div>

            {!session.isCompleted && (
              <div className="mb-3 sm:mb-4">
                <div className="flex justify-between text-xs font-medium text-[#9CA3AF] mb-1.5 sm:mb-2">
                  <span>점검 진행률</span>
                  <span className="tabular-nums font-bold text-white">
                    {session.completionPct}%
                  </span>
                </div>
                <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-[#F59E0B] h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${session.completionPct}%` }}
                  />
                </div>
              </div>
            )}

            {session.score !== undefined && scoreCfg && tone && (
              <div
                className={cn(
                  'mb-3 sm:mb-4 p-3 sm:p-4 rounded-xl border flex items-center justify-between gap-3',
                  tone.box
                )}
              >
                <div>
                  <span className={cn('text-[11px] sm:text-xs font-semibold block mb-0.5 sm:mb-1', tone.label)}>
                    {session.isCompleted ? '최종 준비도 점수' : '현재 준비도 점수'}
                  </span>
                  <span className="text-xl sm:text-2xl font-extrabold text-white leading-none tabular-nums">
                    {session.score}
                    <span className="text-xs sm:text-sm font-medium text-[#9CA3AF] ml-0.5">점</span>
                  </span>
                </div>
                <span
                  className={cn(
                    'text-[11px] sm:text-sm font-semibold px-2.5 sm:px-3 py-1 rounded-full shrink-0',
                    tone.badge
                  )}
                >
                  {scoreCfg.label}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-white/8">
              <div className="flex items-center gap-1.5 text-xs text-[#717784] tabular-nums">
                <Clock size={12} />
                {new Date(session.updatedAt).toLocaleDateString('ko-KR')}
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#CBD5E1] group-hover:text-[#F59E0B] transition-colors">
                {session.isCompleted ? '리포트 보기' : '이어서 점검'}
                <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </Link>
        )
      })}

      {hiddenMobileCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAllMobile((prev) => !prev)}
          className="md:hidden w-full py-2.5 px-4 rounded-xl bg-[#13151C] border border-white/12 text-xs font-bold text-[#CBD5E1] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>
            {showAllMobile ? '검증 목록 접기' : `나머지 ${hiddenMobileCount}개 브랜드 더보기`}
          </span>
          <ChevronDown
            size={14}
            className={cn('text-[#F59E0B] transition-transform', showAllMobile && 'rotate-180')}
          />
        </button>
      )}
    </div>
  )
}
