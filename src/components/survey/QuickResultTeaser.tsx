'use client'

import { AlertTriangle, CheckCircle2, ArrowDown } from 'lucide-react'
import type { Question, QuestionAnswer } from '@/types'
import { QuestionEngine } from '@/lib/question-engine'

interface Props {
  questions: Question[]
  answers: QuestionAnswer[]
}

export default function QuickResultTeaser({ questions, answers }: Props) {
  const quickQuestions = questions.filter((q) => q.is_quick_check)
  const answersMap: Record<string, QuestionAnswer> = {}
  answers.forEach((a) => {
    answersMap[a.question_id] = a
  })
  const engine = new QuestionEngine({ questions: quickQuestions, answers: answersMap })
  const activeQuickQs = engine.buildQueue()

  let totalWeight = 0
  let scoreWeight = 0

  activeQuickQs.forEach((q) => {
    totalWeight += q.risk_weight
    const a = answers.find((ans) => ans.question_id === q.id)
    if (a && a.answer_state === 'confirmed') {
      scoreWeight += q.risk_weight
    }
  })

  const score = totalWeight > 0 ? Math.round((scoreWeight / totalWeight) * 100) : 0

  let tone = {
    isGood: false,
    scoreText: 'text-rose-600 dark:text-rose-400',
    boxBg: 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900',
    titleText: 'text-rose-900 dark:text-rose-200',
    descText: 'text-rose-800/80 dark:text-rose-300/90',
    iconColor: 'text-rose-600 dark:text-rose-400',
    message: '다수의 핵심 항목이 확인되지 않아 주의가 필요한 상태입니다.',
    subMessage:
      '구두로 안내받은 내용이 계약서에 없거나 예상치 못한 위약금 조건이 포함될 수 있습니다. 아래 정밀 점검으로 빠진 항목을 확인해 주세요.',
  }

  if (score >= 80) {
    tone = {
      isGood: true,
      scoreText: 'text-[#059669] dark:text-[#34D399]',
      boxBg: 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#A7F3D0] dark:border-emerald-900',
      titleText: 'text-[#065F46] dark:text-emerald-200',
      descText: 'text-[#047857] dark:text-emerald-300/90',
      iconColor: 'text-[#059669] dark:text-[#34D399]',
      message: '기본적인 핵심 항목은 비교적 잘 확인하셨습니다.',
      subMessage:
        '다만 나머지 세부 항목에 숨은 비용이나 계약 조건 리스크가 있을 수 있습니다. 아래 카테고리로 정밀 점검을 마저 진행해 보세요.',
    }
  } else if (score >= 50) {
    tone = {
      isGood: false,
      scoreText: 'text-amber-600 dark:text-amber-400',
      boxBg: 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
      titleText: 'text-amber-900 dark:text-amber-200',
      descText: 'text-amber-800/80 dark:text-amber-300/90',
      iconColor: 'text-amber-600 dark:text-amber-400',
      message: '일부 핵심 항목이 아직 확인되지 않았습니다.',
      subMessage:
        '확인하지 않고 넘어간 조항이 추후 추가 비용이나 분쟁으로 이어질 수 있습니다. 아래 카테고리에서 정밀 점검을 이어가세요.',
    }
  }

  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] block mb-0.5">
            빠른 진단 결과
          </span>
          <h2 className="text-lg font-bold text-[#0F1C2E] dark:text-white break-keep">
            현재 계약 준비도{' '}
            <span className={`${tone.scoreText} text-2xl font-extrabold tabular-nums ml-1`}>
              {score}점
            </span>
          </h2>
        </div>
      </div>

      <p className="text-sm text-[#475569] dark:text-[#94A3B8] mb-4 break-keep">{tone.message}</p>

      <div className={`${tone.boxBg} border rounded-xl p-4 flex gap-3 items-start mb-5`}>
        {tone.isGood ? (
          <CheckCircle2 size={18} className={`${tone.iconColor} shrink-0 mt-0.5`} />
        ) : (
          <AlertTriangle size={18} className={`${tone.iconColor} shrink-0 mt-0.5`} />
        )}
        <div>
          <h3 className={`font-bold ${tone.titleText} text-sm mb-1 break-keep`}>
            세부 항목에 숨어 있는 리스크까지 확인해 보세요
          </h3>
          <p className={`${tone.descText} text-xs leading-relaxed break-keep`}>{tone.subMessage}</p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#059669] dark:text-[#34D399]">
        <ArrowDown size={14} />
        <span>아래 카테고리를 선택해 정밀 점검을 계속 진행하세요</span>
      </div>
    </div>
  )
}
