'use client'

import Link from 'next/link'
import { AlertTriangle, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react'
import type { CategoryProgressSummary } from '@/lib/session-readiness'

interface Props {
  sessionId: string
  readinessScore: number
  overallProgressPct: number
  confirmedCount: number
  totalQuestions: number
  ftcAutoCount: number
  recommendedNextCategory: CategoryProgressSummary | null
}

/**
 * 빠른 진단 직후 허브에 표시되는 예비 준비도 카드
 * 허브 · 리포트 · 대시보드와 동일한 통합 준비도 점수를 사용하며,
 * 이어지는 정밀 점검에 따라 같은 점수가 그대로 누적 상승합니다.
 */
export default function QuickResultTeaser({
  sessionId,
  readinessScore,
  overallProgressPct,
  confirmedCount,
  totalQuestions,
  ftcAutoCount,
  recommendedNextCategory,
}: Props) {
  let tone = {
    isGood: false,
    scoreText: 'text-[#F59E0B]',
    boxBg: 'bg-[#F59E0B]/10 border-[#F59E0B]/30',
    titleText: 'text-amber-200',
    descText: 'text-[#CBD5E1]',
    iconColor: 'text-[#F59E0B]',
    message: '빠른 진단이 완료되어 현재 예비 준비도가 산출되었습니다.',
    subMessage:
      '지금 점수는 전체 검증 기준에서 현재까지 확인된 항목만 반영한 예비 점수입니다. 아래 추천 영역을 순서대로 점검하면 같은 준비도 점수가 그대로 누적 상승합니다.',
  }

  if (readinessScore >= 75) {
    tone = {
      isGood: true,
      scoreText: 'text-emerald-400',
      boxBg: 'bg-emerald-500/10 border-emerald-500/25',
      titleText: 'text-emerald-200',
      descText: 'text-emerald-100/85',
      iconColor: 'text-emerald-400',
      message: '핵심 항목과 기초 조건이 탄탄하게 확인되고 있습니다.',
      subMessage:
        '나머지 영역에서 세부 계약 조건과 현장 확인만 마무리하면 계약 서명 준비를 끝낼 수 있습니다.',
    }
  } else if (readinessScore < 20) {
    tone = {
      isGood: false,
      scoreText: 'text-rose-400',
      boxBg: 'bg-rose-500/10 border-rose-500/25',
      titleText: 'text-rose-200',
      descText: 'text-rose-100/85',
      iconColor: 'text-rose-400',
      message: '아직 확인되지 않은 항목이 많아 계약 전 추가 점검이 꼭 필요합니다.',
      subMessage:
        '구두 설명과 다른 추가 비용·위약금 조항이 숨어 있을 수 있으므로, 아래 추천 영역부터 바로 확인해 보세요.',
    }
  }

  return (
    <div className="bg-[#13151C] rounded-2xl p-5 sm:p-6 border border-[#F59E0B]/35 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#F59E0B] mb-1">
            <Sparkles size={13} />
            빠른 진단 완료 · 예비 준비도
          </span>
          <h2 className="text-lg sm:text-xl font-bold text-white break-keep flex items-baseline gap-2">
            <span>예비 준비도</span>
            <span className={`${tone.scoreText} text-2xl sm:text-3xl font-extrabold tabular-nums`}>
              {readinessScore}점
            </span>
          </h2>
          <p className="text-xs text-[#A8B0BE] mt-1 tabular-nums">
            기본 {totalQuestions}개 중 {confirmedCount}개 확인 · 미확인 {Math.max(0, totalQuestions - confirmedCount)}개 ({overallProgressPct}% 진행)
            {ftcAutoCount > 0 ? ` · 공정위 공식 ${ftcAutoCount}건 자동 반영` : ''}
          </p>
        </div>

        {recommendedNextCategory && (
          <Link
            href={`/session/${sessionId}/survey?step=${recommendedNextCategory.step}`}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            다음 추천: {recommendedNextCategory.label}
            <ArrowRight size={15} />
          </Link>
        )}
      </div>

      <p className="text-sm text-[#CBD5E1] break-keep">{tone.message}</p>

      <div className={`${tone.boxBg} border rounded-xl p-4 flex gap-3 items-start`}>
        {tone.isGood ? (
          <CheckCircle2 size={18} className={`${tone.iconColor} shrink-0 mt-0.5`} />
        ) : (
          <AlertTriangle size={18} className={`${tone.iconColor} shrink-0 mt-0.5`} />
        )}
        <div className="space-y-1">
          <h3 className={`font-bold ${tone.titleText} text-sm break-keep`}>
            정밀 점검을 진행할수록 같은 점수가 실시간 갱신됩니다
          </h3>
          <p className={`${tone.descText} text-xs leading-relaxed break-keep`}>{tone.subMessage}</p>
        </div>
      </div>
    </div>
  )
}
