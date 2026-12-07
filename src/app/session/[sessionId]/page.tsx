export const dynamic = 'force-dynamic'

import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { QuestionEngine } from '@/lib/question-engine'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import CategoryHubClient from '@/components/survey/CategoryHubClient'
import BrandNewsSection from '@/components/survey/BrandNewsSection'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import type { QuestionAnswer } from '@/types'

interface Props {
  params: Promise<{ sessionId: string }>
  searchParams: Promise<{ completed?: string; quick?: string }>
}

const HUB_STEPS = new Set([1, 3, 4, 5, 6, 7])

export default async function SessionHubPage({ params, searchParams }: Props) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, { sessionId }, { completed, quick }] = await Promise.all([
    supabase.auth.getUser(),
    params,
    searchParams,
  ])

  if (!user) redirect('/login')
  const userId = user.id

  const [sessionResult, allQuestions, answersResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*)')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
  ])

  const session = sessionResult.data
  if (!session) {
    redirect('/dashboard')
  }

  const brand = session.brand as { brand_name: string; hq_name: string } | null
  const typedQuestions = allQuestions.filter((q) => HUB_STEPS.has(q.step_number))
  const typedAnswers = (answersResult.data ?? []) as QuestionAnswer[]

  const quickCheckQuestions = typedQuestions.filter((q) => q.is_quick_check)
  const answersMap: Record<string, QuestionAnswer> = {}
  typedAnswers.forEach((a) => {
    answersMap[a.question_id] = a
  })
  const engine = new QuestionEngine({ questions: quickCheckQuestions, answers: answersMap })
  const activeQuickQs = engine.buildQueue()

  const isQuickCheckCompleted =
    activeQuickQs.length === 0 ||
    activeQuickQs.every((q) => {
      const a = typedAnswers.find((ans) => ans.question_id === q.id)
      return a && a.answer_state !== 'not_checked'
    })

  if (!isQuickCheckCompleted && quick !== 'done') {
    redirect(`/session/${sessionId}/quick`)
  }

  const justCompletedStep = completed ? parseInt(completed, 10) : null
  const brandName = brand?.brand_name ?? ''
  const ftcSummary = brandName
    ? await findFtcBrandRecord(brandName, brand?.hq_name).catch(() => null)
    : null

  return (
    <CategoryHubClient
      sessionId={sessionId}
      brandName={brandName}
      hqName={brand?.hq_name ?? ''}
      ftcSummary={ftcSummary}
      initialQuestions={typedQuestions}
      initialAnswers={typedAnswers}
      justCompletedStep={Number.isNaN(justCompletedStep) ? null : justCompletedStep}
      showTeaser={quick === 'done'}
      newsSlot={
        brandName ? (
          <Suspense
            fallback={
              <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-6 mb-8 space-y-3 animate-pulse">
                <div className="h-4 w-32 bg-[#E2E8F0] dark:bg-[#1E293B] rounded" />
                <div className="h-10 bg-[#F1F4F8] dark:bg-[#182234] rounded-xl" />
                <div className="h-10 bg-[#F1F4F8] dark:bg-[#182234] rounded-xl" />
              </div>
            }
          >
            <BrandNewsSection brandName={brandName} />
          </Suspense>
        ) : null
      }
    />
  )
}
