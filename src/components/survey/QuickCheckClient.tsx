'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { QuestionEngine } from '@/lib/question-engine'
import { useSurveyStore, saveAnswer, flushPendingAnswerSaves } from '@/store/surveyStore'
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

  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next')

  const initialMap = useMemo(
    () => Object.fromEntries(initialAnswers.map((a) => [a.question_id, a])),
    [initialAnswers]
  )

  const prefilledCount = useMemo(() => {
    const baseQueue = new QuestionEngine({ questions: initialQuestions, answers: initialMap }).buildQueue()
    return baseQueue.filter((q) => {
      const a = initialMap[q.id]
      return a && a.answer_state !== 'not_checked'
    }).length
  }, [initialQuestions, initialMap])

  const [currentQ, setCurrentQ] = useState<Question | null>(() => {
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
        .then((saved) => {
          if (saved) setAnswer(saved, targetQ.question_key)
        })
        .catch((err) => console.error('빠른 진단 답변 저장 실패:', err))
    },
    [currentQ, sessionId, setAnswer]
  )

  const handleNext = useCallback(async () => {
    if (!currentQ) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const next = engine.getNext(currentQ.id)
    if (next) {
      setSlideDirection('next')
      setCurrentQ(next)
      setCurrentQuestion(next.id)
    } else {
      await flushPendingAnswerSaves()
      router.replace(`/session/${sessionId}?quick=done`)
    }
  }, [currentQ, engine, setCurrentQuestion, router, sessionId])

  const handlePrevious = useCallback(() => {
    if (!currentQ) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const prev = engine.getPrevious(currentQ.id)
    if (prev) {
      setSlideDirection('prev')
      setCurrentQ(prev)
      setCurrentQuestion(prev.id)
    } else {
      router.push('/dashboard')
    }
  }, [currentQ, engine, setCurrentQuestion, router])

  if (!currentQ) {
    return (
      <div className="min-h-[100dvh] bg-[#0B0C10] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#F59E0B] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const progress = engine.getProgress(currentQ.id)
  const remainingTotal = Math.max(1, progress.total - prefilledCount)
  const remainingCurrent = Math.max(1, Math.min(remainingTotal, progress.current - prefilledCount))
  const displayProgress = {
    ...progress,
    current: remainingCurrent,
    total: remainingTotal,
    percentage: remainingTotal > 0 ? Math.round((remainingCurrent / remainingTotal) * 100) : 100,
  }

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#0B0C10] flex flex-col">
      <header className="shrink-0 z-30 bg-[#0B0C10]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={async () => {
              await flushPendingAnswerSaves()
              router.push('/dashboard')
            }}
            className="text-[#9CA3AF] font-medium text-sm hover:text-white transition-colors min-h-[36px] px-1.5 -ml-1.5 inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ArrowLeft size={15} />
            나가기
          </button>
          <div className="flex flex-col items-center min-w-0">
            <span className="font-bold text-sm text-white truncate max-w-[160px] sm:max-w-[240px]">
              {brandName} 빠른 진단
            </span>
            {prefilledCount > 0 && (
              <span className="text-[10px] font-semibold text-emerald-400 truncate max-w-[220px]">
                사전 조건·공정위 {prefilledCount}개 자동 반영됨
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={`/session/${sessionId}?hub=1`}
              className="text-[11px] font-semibold text-[#9CA3AF] hover:text-[#F59E0B] transition-colors"
            >
              전체 항목 보기
            </Link>
            <span className="text-xs font-bold text-[#F59E0B] tabular-nums">
              {String(displayProgress.current).padStart(2, '0')} / {String(displayProgress.total).padStart(2, '0')}
            </span>
          </div>
        </div>
        <div className="h-[2px] bg-white/10">
          <div
            className="bg-[#F59E0B] h-full transition-all duration-300 ease-out"
            style={{ width: `${displayProgress.percentage}%` }}
          />
        </div>
      </header>

      <main className="flex-1 min-h-0 w-full flex flex-col">
        <QuestionCard
          key={currentQ.id}
          question={currentQ}
          currentAnswer={activeAnswers[currentQ.id]}
          onAnswer={handleAnswer}
          onNext={handleNext}
          onPrevious={handlePrevious}
          hasPrevious={!!engine.getPrevious(currentQ.id)}
          hasNext={!engine.isComplete(currentQ.id)}
          progress={displayProgress}
          slideDirection={slideDirection}
          hideProgressHeader
        />
      </main>
    </div>
  )
}
