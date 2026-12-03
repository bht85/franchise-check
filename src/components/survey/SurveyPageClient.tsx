'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { QuestionEngine } from '@/lib/question-engine'
import { useSurveyStore, saveAnswer } from '@/store/surveyStore'
import QuestionCard from '@/components/survey/QuestionCard'
import type { Question, QuestionAnswer, AnswerState, SourceType } from '@/types'

// ── 카테고리 맵 ───────────────────────────────────────────────
const CATEGORY_MAP: Record<number, { label: string; icon: string }> = {
  1: { label: '나의 창업 상황', icon: '💰' },
  3: { label: '본사 상담 내용', icon: '🤝' },
  4: { label: '투자금/비용 확인', icon: '💵' },
  5: { label: '매출/수익 확인', icon: '📊' },
  6: { label: '계약조건 확인', icon: '📋' },
  7: { label: '본사/가맹점 확인', icon: '🔍' },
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
  const { answers, answersByKey, setSession, setCurrentQuestion, setAnswer, setAnswers, setSaving } =
    useSurveyStore()

  const [isMounted, setIsMounted] = useState(false)
  const [isReportLoading, setIsReportLoading] = useState(false)

  // 초기화
  useEffect(() => {
    setIsMounted(true)
    setSession(sessionId)
    const keyMap: Record<string, string> = {}
    for (const q of initialQuestions) {
      keyMap[q.id] = q.question_key
    }
    setAnswers(initialAnswers, keyMap)
  }, [sessionId, initialQuestions, initialAnswers, setSession, setAnswers])

  // 질문 엔진
  const engine = new QuestionEngine({
    questions: initialQuestions,
    answers,
  })

  const [currentQuestion, setCurrentQ] = useState<Question | null>(() => {
    const queue = engine.buildQueue()
    const stored = useSurveyStore.getState().currentQuestionId
    const storedQ = stored ? queue.find((q) => q.id === stored) : null
    return storedQ ?? queue[0] ?? null
  })

  const progress = currentQuestion
    ? engine.getProgress(currentQuestion.id)
    : { current: 1, total: 1, percentage: 0, step: 1, stepLabel: '시작' }

  const handleAnswer = useCallback(
    async (value: unknown, state: AnswerState, sourceType?: SourceType) => {
      if (!currentQuestion) return
      setSaving(true)
      try {
        const saved = await saveAnswer({
          sessionId,
          questionId: currentQuestion.id,
          questionKey: currentQuestion.question_key,
          value,
          state,
          sourceType,
        })
        setAnswer(saved, currentQuestion.question_key)
      } catch (err) {
        console.error('답변 저장 실패:', err)
      } finally {
        setSaving(false)
      }
    },
    [currentQuestion, sessionId, setSaving, setAnswer]
  )

  const handleNext = useCallback(async () => {
    if (!currentQuestion) return
    // 엔진 답변 업데이트
    engine.updateAnswers(useSurveyStore.getState().answers)
    const next = engine.getNext(currentQuestion.id)
    if (next) {
      setCurrentQ(next)
      setCurrentQuestion(next.id)
    } else {
      // 카테고리 모드: 해당 step 완료 → 허브로 복귀
      if (stepNumber != null) {
        router.push(`/session/${sessionId}?completed=${stepNumber}`)
        return
      }
      // 전체 모드: 리포트 생성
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
      } catch (err) {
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

  // ── 카테고리 모드 헤더 ────────────────────────────────────
  const categoryInfo = stepNumber != null ? CATEGORY_MAP[stepNumber] : null

  if (!isMounted || !currentQuestion) {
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
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">입력하신 내용을 분석하고 있습니다...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-[100dvh]">
      {/* 카테고리 모드 서브 헤더 */}
      {categoryInfo && (
        <div className="bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 py-2.5 sticky top-0 z-30">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <Link
              href={`/session/${sessionId}`}
              className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white transition-colors flex items-center gap-1 shrink-0 min-h-[40px]"
            >
              <span>←</span><span className="hidden sm:inline"> 카테고리 목록</span><span className="sm:hidden"> 목록</span>
            </Link>
            <span className="text-xs sm:text-sm font-semibold text-[#0F1C2E] dark:text-white truncate text-center min-w-0 tabular-nums">
              {categoryInfo.label} · {progress.current}/{progress.total}
            </span>
            <div className="w-8 sm:w-28 shrink-0" />
          </div>
        </div>
      )}

      <QuestionCard
        key={currentQuestion.id}
        question={currentQuestion}
        currentAnswer={answers[currentQuestion.id]}
        onAnswer={handleAnswer}
        onNext={handleNext}
        onPrevious={handlePrevious}
        hasPrevious={!!engine.getPrevious(currentQuestion.id)}
        hasNext={!engine.isComplete(currentQuestion.id)}
        progress={progress}
      />
    </div>
  )
}
