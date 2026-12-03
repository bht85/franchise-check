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
    scoreText: 'text-rose-400',
    boxBg: 'bg-rose-500/10 border-rose-500/25',
    titleText: 'text-rose-200',
    descText: 'text-rose-200/80',
    iconColor: 'text-rose-400',
    message: '다수의 핵심 항목이 확인되지 않아 주의가 필요한 상태입니다.',
    subMessage:
      '구두로 안내받은 내용이 계약서에 없거나 예상치 못한 위약금 조건이 포함될 수 있습니다. 아래 정밀 점검으로 빠진 항목을 확인해 주세요.',
  }

  if (score >= 80) {
    tone = {
      isGood: true,
      scoreText: 'text-emerald-400',
      boxBg: 'bg-emerald-500/10 border-emerald-500/25',
      titleText: 'text-emerald-200',
      descText: 'text-emerald-200/80',
      iconColor: 'text-emerald-400',
      message: '기본적인 핵심 항목은 비교적 잘 확인하셨습니다.',
      subMessage:
        '다만 나머지 세부 항목에 숨은 비용이나 계약 조건 리스크가 있을 수 있습니다. 아래 카테고리로 정밀 점검을 마저 진행해 보세요.',
    }
  } else if (score >= 50) {
    tone = {
      isGood: false,
      scoreText: 'text-[#F59E0B]',
      boxBg: 'bg-amber-500/10 border-amber-500/25',
      titleText: 'text-amber-200',
      descText: 'text-amber-100/80',
      iconColor: 'text-[#F59E0B]',
      message: '일부 핵심 항목이 아직 확인되지 않았습니다.',
      subMessage:
        '확인하지 않고 넘어간 조항이 추후 추가 비용이나 분쟁으로 이어질 수 있습니다. 아래 카테고리에서 정밀 점검을 이어가세요.',
    }
  }

  return (
    <div className="bg-[#13151C] rounded-2xl p-5 sm:p-6 border border-white/10">
      <div className="mb-4">
        <span className="text-xs font-bold text-[#F59E0B] block mb-1">빠른 진단 결과</span>
        <h2 className="text-lg font-bold text-white break-keep">
          현재 계약 준비도{' '}
          <span className={`${tone.scoreText} text-2xl font-extrabold tabular-nums ml-1`}>
            {score}점
          </span>
        </h2>
      </div>

      <p className="text-sm text-[#CBD5E1] mb-4 break-keep">{tone.message}</p>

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

      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#F59E0B]">
        <ArrowDown size={14} />
        <span>아래 카테고리를 선택해 정밀 점검을 계속 진행하세요</span>
      </div>
    </div>
  )
}
