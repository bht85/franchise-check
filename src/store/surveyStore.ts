'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QuestionAnswer, AnswerState, SourceType } from '@/types'

interface SurveyState {
  sessionId: string | null
  currentQuestionId: string | null
  answers: Record<string, QuestionAnswer>
  answersByKey: Record<string, QuestionAnswer>
  isSaving: boolean
  lastSavedAt: string | null

  setSession: (sessionId: string) => void
  setCurrentQuestion: (questionId: string) => void
  setAnswer: (answer: QuestionAnswer, questionKey?: string) => void
  setAnswers: (answers: QuestionAnswer[], questionKeyMap: Record<string, string>) => void
  hydrateSession: (
    sessionId: string,
    answers: QuestionAnswer[],
    questionKeyMap: Record<string, string>
  ) => void
  setSaving: (saving: boolean) => void
  reset: () => void
}

export const useSurveyStore = create<SurveyState>()(
  persist(
    (set) => ({
      sessionId: null,
      currentQuestionId: null,
      answers: {},
      answersByKey: {},
      isSaving: false,
      lastSavedAt: null,

      setSession: (sessionId) =>
        set((state) => {
          if (state.sessionId === sessionId) return state
          return {
            sessionId,
            currentQuestionId: null,
            answers: {},
            answersByKey: {},
            isSaving: false,
            lastSavedAt: null,
          }
        }),

      setCurrentQuestion: (questionId) => set({ currentQuestionId: questionId }),

      setAnswer: (answer, questionKey) =>
        set((state) => ({
          answers: {
            ...state.answers,
            [answer.question_id]: answer,
          },
          answersByKey: questionKey
            ? { ...state.answersByKey, [questionKey]: answer }
            : state.answersByKey,
          lastSavedAt: new Date().toISOString(),
        })),

      setAnswers: (answers, questionKeyMap) =>
        set((state) => {
          const newAnswers = { ...state.answers }
          const newAnswersByKey = { ...state.answersByKey }
          for (const a of answers) {
            newAnswers[a.question_id] = a
            const key = questionKeyMap[a.question_id]
            if (key) newAnswersByKey[key] = a
          }
          return { answers: newAnswers, answersByKey: newAnswersByKey }
        }),

      hydrateSession: (sessionId, answers, questionKeyMap) =>
        set((state) => {
          const isSameSession = state.sessionId === sessionId
          const nextAnswers: Record<string, QuestionAnswer> = isSameSession ? { ...state.answers } : {}
          const nextByKey: Record<string, QuestionAnswer> = isSameSession ? { ...state.answersByKey } : {}

          for (const a of answers) {
            const localPrev = nextAnswers[a.question_id]
            const keepLocal =
              isSameSession &&
              localPrev &&
              localPrev.updated_at &&
              a.updated_at &&
              new Date(localPrev.updated_at).getTime() > new Date(a.updated_at).getTime()
            const chosen = keepLocal ? localPrev : a
            nextAnswers[a.question_id] = chosen
            const key = questionKeyMap[a.question_id]
            if (key) nextByKey[key] = chosen
          }

          return {
            sessionId,
            currentQuestionId: isSameSession ? state.currentQuestionId : null,
            answers: nextAnswers,
            answersByKey: nextByKey,
          }
        }),

      setSaving: (saving) => set({ isSaving: saving }),

      reset: () =>
        set({
          sessionId: null,
          currentQuestionId: null,
          answers: {},
          answersByKey: {},
          isSaving: false,
          lastSavedAt: null,
        }),
    }),
    {
      name: 'franchise-check-survey',
      partialize: (state) => ({
        sessionId: state.sessionId,
        currentQuestionId: state.currentQuestionId,
        answers: state.answers,
        answersByKey: state.answersByKey,
      }),
    }
  )
)

const questionSaveSeq = new Map<string, number>()
const inFlightAnswerSaves = new Set<Promise<unknown>>()

/**
 * 페이지 이탈·리포트 생성 직전 진행 중인 비동기 답변 저장 요청이 DB에 모두 커밋되도록 대기
 */
export async function flushPendingAnswerSaves(timeoutMs = 3500): Promise<void> {
  if (inFlightAnswerSaves.size === 0) return
  const pending = Promise.allSettled(Array.from(inFlightAnswerSaves)).then(() => undefined)
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
  await Promise.race([pending, timeout])
}

export async function saveAnswer(params: {
  sessionId: string
  questionId: string
  questionKey: string
  value: unknown
  state: AnswerState
  sourceType?: SourceType
}): Promise<QuestionAnswer | null> {
  const seqKey = `${params.sessionId}:${params.questionId}`
  const mySeq = (questionSaveSeq.get(seqKey) ?? 0) + 1
  questionSaveSeq.set(seqKey, mySeq)

  const task = (async () => {
    const res = await fetch('/api/answers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: params.sessionId,
        question_id: params.questionId,
        answer_value: params.value,
        answer_state: params.state,
        source_type: params.sourceType ?? null,
      }),
    })
    if (!res.ok) throw new Error('답변 저장 실패')
    const data = await res.json()
    // 동일 문항에서 더 최신 클릭이 이미 발생한 경우 느린 이전 응답으로 덮어쓰지 않음
    if (questionSaveSeq.get(seqKey) !== mySeq) {
      return null
    }
    return data.answer as QuestionAnswer
  })()

  inFlightAnswerSaves.add(task)
  try {
    return await task
  } finally {
    inFlightAnswerSaves.delete(task)
  }
}
