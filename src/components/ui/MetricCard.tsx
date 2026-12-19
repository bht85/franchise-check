import Link from 'next/link'
import type { ReactNode } from 'react'
import { CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

export type MetricStatusLevel = 'safe' | 'caution' | 'danger'
export type MetricTone = 'default' | 'accent' | 'positive' | 'caution' | 'danger'

export interface MetricCardProps {
  label: string
  value: string
  unit?: string
  tone?: MetricTone
  statusBadge?: {
    level: MetricStatusLevel
    label: string
  }
  subtext?: string
  source?: string
  criteriaLink?: {
    label: string
    href: string
  }
  icon?: ReactNode
  isLoading?: boolean
  size?: 'compact' | 'default' | 'large'
  className?: string
}

const VALUE_TONE_CLASS: Record<MetricTone, string> = {
  default: 'text-white',
  accent: 'text-[#F59E0B]',
  positive: 'text-emerald-400',
  caution: 'text-[#F59E0B]',
  danger: 'text-rose-400',
}

const STATUS_BADGE_CLASS: Record<MetricStatusLevel, string> = {
  safe: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  caution: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  danger: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
}

function StatusIcon({ level }: { level: MetricStatusLevel }) {
  if (level === 'danger') return <ShieldAlert size={11} className="shrink-0" />
  if (level === 'caution') return <AlertTriangle size={11} className="shrink-0" />
  return <CheckCircle2 size={11} className="shrink-0" />
}

/**
 * 브랜드 상세 · 비교 · 계산기 · 히어로 공통 수치 카드
 * 수치 + 단위 + 출처/연도 + 색·아이콘·텍스트 3중 판정 배지를 일관되게 표시합니다.
 */
export default function MetricCard({
  label,
  value,
  unit,
  tone = 'default',
  statusBadge,
  subtext,
  source,
  criteriaLink,
  icon,
  isLoading = false,
  size = 'default',
  className,
}: MetricCardProps) {
  const paddingClass =
    size === 'compact' ? 'p-2.5 sm:p-3' : size === 'large' ? 'p-4 sm:p-5' : 'p-4'
  const valueSizeClass =
    size === 'compact'
      ? 'text-sm sm:text-base font-extrabold'
      : size === 'large'
      ? 'text-3xl sm:text-4xl font-extrabold tracking-tight'
      : 'text-xl font-extrabold'

  if (isLoading) {
    return (
      <div
        className={cn(
          'bg-[#0B0C10] border border-white/12 rounded-xl flex flex-col justify-between gap-2',
          paddingClass,
          className
        )}
        aria-busy="true"
      >
        <div className="space-y-2">
          <div className="h-3.5 w-20 rounded bg-white/8 animate-pulse" />
          <div className="h-6 w-28 rounded bg-white/10 animate-pulse" />
        </div>
        <div className="h-3 w-24 rounded bg-white/6 animate-pulse" />
      </div>
    )
  }

  return (
    <div
      className={cn(
        'bg-[#0B0C10] border border-white/12 rounded-xl flex flex-col justify-between gap-2',
        paddingClass,
        className
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-1.5 mb-1">
          <p className="text-[11px] sm:text-xs text-[#9CA3AF] flex items-center gap-1 min-w-0 break-keep">
            {icon}
            <span>{label}</span>
          </p>
          {statusBadge && (
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap',
                STATUS_BADGE_CLASS[statusBadge.level]
              )}
            >
              <StatusIcon level={statusBadge.level} />
              <span>{statusBadge.label}</span>
            </span>
          )}
        </div>

        <p className={cn(valueSizeClass, VALUE_TONE_CLASS[tone], 'tabular-nums leading-tight break-keep')}>
          {value}
          {unit && <span className="text-xs sm:text-sm font-semibold text-[#CBD5E1] ml-1">{unit}</span>}
        </p>

        {subtext && (
          <p className="text-[11px] sm:text-xs text-[#9CA3AF] mt-1 tabular-nums break-keep leading-snug">
            {subtext}
          </p>
        )}
      </div>

      {(source || criteriaLink) && (
        <div className="pt-1.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-[#717784]">
          {source && <span className="truncate">{source}</span>}
          {criteriaLink && (
            <Link
              href={criteriaLink.href}
              className="text-[#CBD5E1] hover:text-[#F59E0B] underline underline-offset-2 shrink-0"
            >
              {criteriaLink.label}
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
