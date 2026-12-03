'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { QuestionEngine } from '@/lib/question-engine'
import { useSurveyStore, saveAnswer } from '@/store/surveyStore'
import QuestionCard from '@/components/survey/QuestionCard'
import type { Question, QuestionAnswer, AnswerState, SourceType } from '@/types'

const CATEGORY_MAP: Record<number, { label: string }> = {
  1: { label: '나의 창업 상황' },
  3: { label: '본사 상담 내용' },
  4: { label: '투자금/비용 확인' },
  5: { label: '매출/수익 확인' },
  6: { label: '계약조건 확인' },
  7: { label: '본사/가맹점 확인' },
}

interface SurveyPageClientProps {
  sessionId: string
  initialQuestions: Question[]
  initialAnswers: QuestionAnswer[]
  stepNumber?: number | null
}

export default function SurveyPageClient({
  sessionId,
  initialQuestions,
  initialAnswers,
  stepNumber,
}: SurveyPageClientProps) {
  const router = useRouter()
  const { answers: storeAnswers, sessionId: storeSessionId, setCurrentQuestion, setAnswer, hydrateSession } =
    useSurveyStore()

  const [isReportLoading, setIsReportLoading] = useState(false)

  const activeAnswers = useMemo(() => {
    if (storeSessionId === sessionId && Object.keys(storeAnswers).length > 0) {
      return storeAnswers
    }
    return Object.fromEntries(initialAnswers.map((a) => [a.question_id, a]))
  }, [storeSessionId, sessionId, storeAnswers, initialAnswers])

  useEffect(() => {
    const keyMap: Record<string, string> = {}
    for (const q of initialQuestions) {
      keyMap[q.id] = q.question_key
    }
    hydrateSession(sessionId, initialAnswers, keyMap)
  }, [sessionId, initialQuestions, initialAnswers, hydrateSession])

  const engine = useMemo(
    () =>
      new QuestionEngine({
        questions: initialQuestions,
        answers: activeAnswers,
      }),
    [initialQuestions, activeAnswers]
  )

  const [currentQuestion, setCurrentQ] = useState<Question | null>(() => {
    const initialMap = Object.fromEntries(initialAnswers.map((a) => [a.question_id, a]))
    const queue = new QuestionEngine({
      questions: initialQuestions,
      answers: initialMap,
    }).buildQueue()

    const firstUnanswered = queue.find((q) => {
      const a = initialMap[q.id]
      return !a || a.answer_state === 'not_checked'
    })
    return firstUnanswered ?? queue[0] ?? null
  })

  const progress = currentQuestion
    ? engine.getProgress(currentQuestion.id)
    : { current: 1, total: 1, percentage: 0, step: 1, stepLabel: '시작' }

  const handleAnswer = useCallback(
    (value: unknown, state: AnswerState, sourceType?: SourceType) => {
      if (!currentQuestion) return
      const targetQ = currentQuestion
      const existing = useSurveyStore.getState().answers[targetQ.id]

      const optimistic: QuestionAnswer = {
        id: existing?.id ?? `optimistic-${targetQ.id}`,
        session_id: sessionId,
        question_id: targetQ.id,
        answer_value: value as QuestionAnswer['answer_value'],
        answer_state: state,
        source_type: sourceType ?? null,
        created_at: existing?.created_at ?? new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      setAnswer(optimistic, targetQ.question_key)

      saveAnswer({
        sessionId,
        questionId: targetQ.id,
        questionKey: targetQ.question_key,
        value,
        state,
        sourceType,
      })
        .then((saved) => setAnswer(saved, targetQ.question_key))
        .catch((err) => console.error('답변 저장 실패:', err))
    },
    [currentQuestion, sessionId, setAnswer]
  )

  const handleNext = useCallback(async () => {
    if (!currentQuestion) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const next = engine.getNext(currentQuestion.id)
    if (next) {
      setCurrentQ(next)
      setCurrentQuestion(next.id)
    } else {
      if (stepNumber != null) {
        router.push(`/session/${sessionId}?completed=${stepNumber}`)
        return
      }
      setIsReportLoading(true)
      try {
        const res = await fetch('/api/risk/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id: sessionId }),
        })
        if (!res.ok) throw new Error('분석 실패')
        router.refresh()
        router.push(`/session/${sessionId}/report`)
      } catch {
        alert('분석 중 오류가 발생했습니다.')
        setIsReportLoading(false)
      }
    }
  }, [currentQuestion, engine, sessionId, stepNumber, router, setCurrentQuestion])

  const handlePrevious = useCallback(() => {
    if (!currentQuestion) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const prev = engine.getPrevious(currentQuestion.id)
    if (prev) {
      setCurrentQ(prev)
      setCurrentQuestion(prev.id)
    }
  }, [currentQuestion, engine, setCurrentQuestion])

  const categoryInfo = stepNumber != null ? CATEGORY_MAP[stepNumber] : null

  if (!currentQuestion) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex items-center justify-center">
        <div className="text-center">
          <div className="w-9 h-9 border-2 border-[#059669] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">질문을 불러오는 중입니다...</p>
        </div>
      </div>
    )
  }

  if (isReportLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex items-center justify-center px-4">
        <div className="text-center bg-white dark:bg-[#111827] rounded-2xl p-8 sm:p-10 shadow-sm border border-[#E2E8F0] dark:border-[#1E293B] max-w-sm w-full">
          <div className="w-10 h-10 border-2 border-[#059669] border-t-transparent rounded-full animate-spin mx-auto mb-5" />
          <p className="text-lg font-bold text-[#0F1C2E] dark:text-white mb-1.5">리포트 생성 중</p>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            입력하신 내용을 분석하고 있습니다...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A]">
      <header className="bg-white/95 dark:bg-[#0A0F1A]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] sticky top-0 z-30">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            href={`/session/${sessionId}`}
            className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white transition-colors flex items-center gap-1 shrink-0 min-h-[40px]"
          >
            <span>←</span>
            <span className="hidden sm:inline">카테고리 목록</span>
            <span className="sm:hidden">목록</span>
          </Link>
          <span className="text-xs sm:text-sm font-bold text-[#0F1C2E] dark:text-white truncate text-center min-w-0">
            {categoryInfo ? categoryInfo.label : progress.stepLabel}
          </span>
          <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399] shrink-0 tabular-nums">
            {progress.current} / {progress.total}
          </span>
        </div>
        <div className="h-1 bg-[#E2E8F0] dark:bg-[#1E293B]">
          <div
            className="h-1 bg-[#059669] transition-all duration-300 ease-out"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
      </header>

      <QuestionCard
        key={currentQuestion.id}
        question={currentQuestion}
        currentAnswer={activeAnswers[currentQuestion.id]}
        onAnswer={handleAnswer}
        onNext={handleNext}
        onPrevious={handlePrevious}
        hasPrevious={!!engine.getPrevious(currentQuestion.id)}
        hasNext={!engine.isComplete(currentQuestion.id)}
        progress={progress}
        hideProgressHeader
      />
    </div>
  )
}
