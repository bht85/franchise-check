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
  const { answers, setSession, setCurrentQuestion, setAnswer, setAnswers, setSaving } = useSurveyStore()

  const [isMounted, setIsMounted] = useState(false)

  // 1. 초기화
  useEffect(() => {
    setSession(sessionId)
    
    // 키 맵 만들기 (Quick Check용이라 안 쓰이더라도 구색 맞춤)
    const keyMap: Record<string, string> = {}
    initialQuestions.forEach(q => { keyMap[q.id] = q.question_key })
    
    setAnswers(initialAnswers, keyMap)
    setIsMounted(true)
  }, [sessionId, brandName, initialAnswers, initialQuestions, setSession, setAnswers])

  // 2. 엔진 인스턴스
  const engine = useMemo(() => {
    return new QuestionEngine({ questions: initialQuestions, answers })
  }, [initialQuestions, answers])

  const activeQuestions = engine.buildQueue()

  // 3. 현재 문항 상태
  const [currentQ, setCurrentQ] = useState<Question | null>(null)

  useEffect(() => {
    if (isMounted && activeQuestions.length > 0 && !currentQ) {
      // 가장 처음 들어왔을 때, 안 푼 첫 번째 문제로 이동
      const firstUnanswered = activeQuestions.find(
        (q) => !answers[q.id] || answers[q.id].answer_state === 'not_checked'
      )
      
      if (!firstUnanswered) {
        // 다 풀었으면? 완료 처리
        router.replace(`/session/${sessionId}?quick=done`)
        return
      }

      setCurrentQ(firstUnanswered)
      setCurrentQuestion(firstUnanswered.id)
    } else if (isMounted && activeQuestions.length === 0) {
      // 조건에 의해 활성화된 Quick Check 문항이 아예 없는 경우
      router.replace(`/session/${sessionId}?quick=done`)
    }
  }, [isMounted, activeQuestions, answers, currentQ, setCurrentQuestion, router, sessionId])

  // 4. 핸들러
  const handleAnswer = useCallback(
    async (value: unknown, state: AnswerState, sourceType?: SourceType) => {
      if (!currentQ) return
      setSaving(true)
      try {
        const saved = await saveAnswer({
          sessionId,
          questionId: currentQ.id,
          questionKey: currentQ.question_key,
          value,
          state,
          
          sourceType
        })
        setAnswer(saved)
      } finally {
        setSaving(false)
      }
    },
    [currentQ, sessionId, setSaving, setAnswer]
  )

  const handleNext = useCallback(async () => {
    if (!currentQ) return
    engine.updateAnswers(useSurveyStore.getState().answers)
    const next = engine.getNext(currentQ.id)
    if (next) {
      setCurrentQ(next)
      setCurrentQuestion(next.id)
    } else {
      // 마지막 완료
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

  if (!isMounted || !currentQ) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#059669] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const progress = engine.getProgress(currentQ.id)

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex flex-col">
      <header className="bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <button onClick={handlePrevious} className="text-[#475569] dark:text-[#94A3B8] font-medium text-sm hover:text-[#0F1C2E] dark:hover:text-white transition-colors min-h-[40px] px-2 -ml-2 flex items-center cursor-pointer">
          {engine.getPrevious(currentQ.id) ? '← 이전' : '← 취소'}
        </button>
        <span className="font-bold text-sm text-[#0F1C2E] dark:text-white truncate max-w-[180px] sm:max-w-[240px]">{brandName} 빠른 진단</span>
        <div className="w-10" />
      </header>

      <div className="bg-white dark:bg-[#111827] px-4 py-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mb-2">
            <span className="text-[#059669] dark:text-[#34D399] flex items-center gap-1.5 tabular-nums">
              <span className="bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-[#34D399] border border-[#A7F3D0] dark:border-emerald-900 px-2 py-0.5 rounded-full text-[10px]">
                QUICK CHECK
              </span>
              {progress.current} / {progress.total}
            </span>
            <span className="tabular-nums">{progress.percentage}%</span>
          </div>
          <div className="w-full bg-[#E2E8F0] dark:bg-[#1E293B] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-[#059669] h-full transition-all duration-300 ease-out rounded-full"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
        </div>
      </div>

      <main className="flex-1 w-full flex flex-col">
        <div className="flex-1" key={currentQ.id}>
          <QuestionCard
            question={currentQ}
            currentAnswer={answers[currentQ.id]}
            onAnswer={handleAnswer}
            onNext={handleNext}
            onPrevious={handlePrevious}
            hasPrevious={!!engine.getPrevious(currentQ.id)}
            hasNext={!engine.isComplete(currentQ.id)}
            progress={progress}
          />
        </div>
      </main>
    </div>
  )
}
