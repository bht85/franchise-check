'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, FileSearch } from 'lucide-react'
import { QuestionEngine } from '@/lib/question-engine'
import { useSurveyStore, saveAnswer, flushPendingAnswerSaves } from '@/store/surveyStore'
import QuestionCard, { type SurveyDocExtractionSummary } from '@/components/survey/QuestionCard'
import { trackFunnelEvent } from '@/lib/analytics'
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
  isPremium?: boolean
  brandName?: string
  docExtractionsByField?: Record<string, SurveyDocExtractionSummary>
}

export default function SurveyPageClient({
  sessionId,
  initialQuestions,
  initialAnswers,
  stepNumber,
  isPremium = false,
  brandName = '',
  docExtractionsByField,
}: SurveyPageClientProps) {
  const router = useRouter()
  const { answers: storeAnswers, sessionId: storeSessionId, setCurrentQuestion, setAnswer, hydrateSession } =
    useSurveyStore()

  const [isReportLoading, setIsReportLoading] = useState(false)
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next')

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

  const autoSkippedCount = useMemo(() => {
    return initialQuestions.filter((q) => {
      const a = activeAnswers[q.id]
      return a?.source_type === 'disclosure_doc' && a.answer_state === 'confirmed'
    }).length
  }, [initialQuestions, activeAnswers])

  const engine = useMemo(
    () =>
      new QuestionEngine({
        questions: initialQuestions,
        answers: activeAnswers,
        skipDisclosureAutoFilled: true,
      }),
    [initialQuestions, activeAnswers]
  )

  const [currentQuestion, setCurrentQ] = useState<Question | null>(() => {
    const initialMap = Object.fromEntries(initialAnswers.map((a) => [a.question_id, a]))
    const queue = new QuestionEngine({
      questions: initialQuestions,
      answers: initialMap,
      skipDisclosureAutoFilled: true,
    }).buildQueue()

    const firstUnanswered = queue.find((q) => {
      const a = initialMap[q.id]
      return !a || a.answer_state === 'not_checked'
    })
    return firstUnanswered ?? queue[0] ?? null
  })

  useEffect(() => {
    if (engine.buildQueue().length === 0) {
      router.replace(
        stepNumber != null
          ? `/session/${sessionId}?completed=${stepNumber}&hub=1`
          : `/session/${sessionId}?hub=1`
      )
    }
  }, [engine, router, sessionId, stepNumber])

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
        .then((saved) => {
          if (saved) setAnswer(saved, targetQ.question_key)
        })
        .catch((err) => console.error('답변 저장 실패:', err))
    },
    [currentQuestion, sessionId, setAnswer]
  )

  const handleNext = useCallback(async () => {
    if (!currentQuestion) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const next = engine.getNext(currentQuestion.id)
    if (next) {
      setSlideDirection('next')
      setCurrentQ(next)
      setCurrentQuestion(next.id)
    } else {
      if (stepNumber != null) {
        await flushPendingAnswerSaves()
        trackFunnelEvent('verification_complete', {
          session_id: sessionId,
          brand_name: brandName,
          channel: `step_${stepNumber}`,
        })
        router.push(`/session/${sessionId}?completed=${stepNumber}`)
        return
      }
      setIsReportLoading(true)
      try {
        await flushPendingAnswerSaves()
        trackFunnelEvent('verification_complete', {
          session_id: sessionId,
          brand_name: brandName,
          channel: 'full_survey',
        })
        const res = await fetch('/api/risk/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id: sessionId }),
        })
        if (!res.ok) throw new Error('분석 실패')
        trackFunnelEvent('report_generated', {
          session_id: sessionId,
          brand_name: brandName,
        })
        router.refresh()
        router.push(`/session/${sessionId}/report`)
      } catch {
        alert('분석 중 오류가 발생했습니다.')
        setIsReportLoading(false)
      }
    }
  }, [currentQuestion, engine, sessionId, brandName, stepNumber, router, setCurrentQuestion])

  const handlePrevious = useCallback(() => {
    if (!currentQuestion) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const prev = engine.getPrevious(currentQuestion.id)
    if (prev) {
      setSlideDirection('prev')
      setCurrentQ(prev)
      setCurrentQuestion(prev.id)
    } else {
      router.push(`/session/${sessionId}?hub=1`)
    }
  }, [currentQuestion, engine, setCurrentQuestion, router, sessionId])

  const categoryInfo = stepNumber != null ? CATEGORY_MAP[stepNumber] : null

  if (!currentQuestion) {
    return (
      <div className="min-h-[100dvh] bg-[#0B0C10] flex items-center justify-center">
        <div className="text-center">
          <div className="w-9 h-9 border-2 border-[#F59E0B] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-[#9CA3AF]">질문을 불러오는 중입니다...</p>
        </div>
      </div>
    )
  }

  if (isReportLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#0B0C10] flex items-center justify-center px-4">
        <div className="text-center bg-[#13151C] rounded-2xl p-8 sm:p-10 border border-white/10 max-w-sm w-full">
          <div className="w-10 h-10 border-2 border-[#F59E0B] border-t-transparent rounded-full animate-spin mx-auto mb-5" />
          <p className="text-lg font-bold text-white mb-1.5">리포트 생성 중</p>
          <p className="text-sm text-[#9CA3AF] leading-relaxed">
            입력하신 내용을 분석하고 있습니다...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-[#0B0C10]">
      <header className="shrink-0 bg-[#0B0C10]/95 backdrop-blur-md border-b border-white/10 z-30">
        <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={async () => {
              await flushPendingAnswerSaves()
              router.push(`/session/${sessionId}?hub=1`)
            }}
            className="text-sm font-medium text-[#9CA3AF] hover:text-white transition-colors inline-flex items-center gap-1 shrink-0 min-h-[36px] -ml-1 px-1 cursor-pointer"
          >
            <ArrowLeft size={15} />
            나가기
          </button>
          <div className="flex flex-col items-center min-w-0">
            <span className="text-xs sm:text-sm font-bold text-white truncate text-center min-w-0">
              {categoryInfo ? categoryInfo.label : progress.stepLabel}
            </span>
            {autoSkippedCount > 0 && (
              <span className="text-[10px] font-semibold text-emerald-400 truncate">
                공정위 공식 데이터 {autoSkippedCount}문항 자동 반영(생략됨)
              </span>
            )}
          </div>
          <span className="text-xs font-bold text-[#F59E0B] shrink-0 tabular-nums">
            {String(progress.current).padStart(2, '0')} / {String(progress.total).padStart(2, '0')}
          </span>
        </div>
        <div className="h-[2px] bg-white/10">
          <div
            className="h-[2px] bg-[#F59E0B] transition-all duration-300 ease-out"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col">
        {stepNumber === 6 && (
          <div className="max-w-2xl w-full mx-auto px-4 pt-2.5 shrink-0">
            <Link
              href={`/session/${sessionId}/upload`}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#F59E0B]/10 hover:bg-[#F59E0B]/18 border border-[#F59E0B]/30 text-xs font-semibold text-[#FBBF24] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <FileSearch size={14} className="shrink-0" />
                계약서·정보공개서 원문이 있다면 AI 서류 스캔으로 조항 자동 추출하기
              </span>
              <span className="font-bold shrink-0">AI 스캔 →</span>
            </Link>
          </div>
        )}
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
          slideDirection={slideDirection}
          hideProgressHeader
          sessionId={sessionId}
          isPremium={isPremium}
          brandName={brandName}
          docExtractionsByField={docExtractionsByField}
        />
      </div>
    </div>
  )
}
