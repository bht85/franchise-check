'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { QuestionEngine } from '@/lib/question-engine'
import { useSurveyStore, saveAnswer } from '@/store/surveyStore'
import QuestionCard from '@/components/survey/QuestionCard'
import type { Question, QuestionAnswer, AnswerState, SourceType } from '@/types'

interface Props {
  sessionId: string
  brandName: string
  initialQuestions: Question[]
  initialAnswers: QuestionAnswer[]
}

export default function QuickCheckClient({
  sessionId,
  brandName,
  initialQuestions,
  initialAnswers,
}: Props) {
  const router = useRouter()
  const { answers: storeAnswers, sessionId: storeSessionId, setCurrentQuestion, setAnswer, hydrateSession } =
    useSurveyStore()

  // 초기 SSR/첫 렌더에서는 props 기반 답변을 바로 사용해 로딩 스피너 깜빡임 제거
  const activeAnswers = useMemo(() => {
    if (storeSessionId === sessionId && Object.keys(storeAnswers).length > 0) {
      return storeAnswers
    }
    return Object.fromEntries(initialAnswers.map((a) => [a.question_id, a]))
  }, [storeSessionId, sessionId, storeAnswers, initialAnswers])

  const [currentQ, setCurrentQ] = useState<Question | null>(() => {
    const initialMap = Object.fromEntries(initialAnswers.map((a) => [a.question_id, a]))
    const queue = new QuestionEngine({ questions: initialQuestions, answers: initialMap }).buildQueue()
    const firstUnanswered = queue.find(
      (q) => !initialMap[q.id] || initialMap[q.id].answer_state === 'not_checked'
    )
    return firstUnanswered ?? queue[0] ?? null
  })

  useEffect(() => {
    const keyMap: Record<string, string> = {}
    initialQuestions.forEach((q) => {
      keyMap[q.id] = q.question_key
    })
    hydrateSession(sessionId, initialAnswers, keyMap)
  }, [sessionId, initialAnswers, initialQuestions, hydrateSession])

  const engine = useMemo(() => {
    return new QuestionEngine({ questions: initialQuestions, answers: activeAnswers })
  }, [initialQuestions, activeAnswers])

  useEffect(() => {
    const queue = new QuestionEngine({
      questions: initialQuestions,
      answers: Object.fromEntries(initialAnswers.map((a) => [a.question_id, a])),
    }).buildQueue()

    if (queue.length === 0) {
      router.replace(`/session/${sessionId}?quick=done`)
      return
    }
    const allAnswered = queue.every((q) => {
      const a = initialAnswers.find((ans) => ans.question_id === q.id)
      return a && a.answer_state !== 'not_checked'
    })
    if (allAnswered) {
      router.replace(`/session/${sessionId}?quick=done`)
    }
  }, [initialQuestions, initialAnswers, router, sessionId])

  const handleAnswer = useCallback(
    (value: unknown, state: AnswerState, sourceType?: SourceType) => {
      if (!currentQ) return
      const targetQ = currentQ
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
        .catch((err) => console.error('빠른 진단 답변 저장 실패:', err))
    },
    [currentQ, sessionId, setAnswer]
  )

  const handleNext = useCallback(() => {
    if (!currentQ) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const next = engine.getNext(currentQ.id)
    if (next) {
      setCurrentQ(next)
      setCurrentQuestion(next.id)
    } else {
      router.replace(`/session/${sessionId}?quick=done`)
    }
  }, [currentQ, engine, setCurrentQuestion, router, sessionId])

  const handlePrevious = useCallback(() => {
    if (!currentQ) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const prev = engine.getPrevious(currentQ.id)
    if (prev) {
      setCurrentQ(prev)
      setCurrentQuestion(prev.id)
    } else {
      router.push('/dashboard')
    }
  }, [currentQ, engine, setCurrentQuestion, router])

  if (!currentQ) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#059669] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const progress = engine.getProgress(currentQ.id)

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0A0F1A]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrevious}
            className="text-[#475569] dark:text-[#94A3B8] font-medium text-sm hover:text-[#0F1C2E] dark:hover:text-white transition-colors min-h-[40px] px-2 -ml-2 flex items-center cursor-pointer"
          >
            {engine.getPrevious(currentQ.id) ? '← 이전' : '← 대시보드'}
          </button>
          <span className="font-bold text-sm text-[#0F1C2E] dark:text-white truncate max-w-[180px] sm:max-w-[240px]">
            {brandName} 빠른 진단
          </span>
          <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
            {progress.current} / {progress.total}
          </span>
        </div>
        <div className="h-1 bg-[#E2E8F0] dark:bg-[#1E293B]">
          <div
            className="bg-[#059669] h-full transition-all duration-300 ease-out"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
      </header>

      <main className="flex-1 w-full flex flex-col">
        <QuestionCard
          key={currentQ.id}
          question={currentQ}
          currentAnswer={activeAnswers[currentQ.id]}
          onAnswer={handleAnswer}
          onNext={handleNext}
          onPrevious={handlePrevious}
          hasPrevious={!!engine.getPrevious(currentQ.id)}
          hasNext={!engine.isComplete(currentQ.id)}
          progress={progress}
          hideProgressHeader
        />
      </main>
    </div>
  )
}
