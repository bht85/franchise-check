export const dynamic = 'force-dynamic'

import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { QuestionEngine } from '@/lib/question-engine'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import CategoryHubClient from '@/components/survey/CategoryHubClient'
import BrandNewsSection from '@/components/survey/BrandNewsSection'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { syncFtcOfficialAnswersForSession } from '@/lib/ftc-auto-answers'
import type { Brand, DocumentExtraction, QuestionAnswer } from '@/types'

interface Props {
  params: Promise<{ sessionId: string }>
  searchParams: Promise<{
    completed?: string
    quick?: string
    hub?: string
    prev_pct?: string
    prev_score?: string
  }>
}

const HUB_STEPS = new Set([1, 3, 4, 5, 6, 7])

export default async function SessionHubPage({ params, searchParams }: Props) {
  const supabase = await createSupabaseServerClient()
  const [
    { data: { user } },
    { sessionId },
    { completed, quick, hub, prev_pct, prev_score },
  ] = await Promise.all([supabase.auth.getUser(), params, searchParams])

  if (!user) redirect('/login')
  const userId = user.id

  const [sessionResult, allQuestions, answersResult, reportResult, docsResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*, brand:brands(*)')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    getCachedActiveQuestions(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
    supabase.from('reports').select('id').eq('session_id', sessionId).maybeSingle(),
    supabase
      .from('documents')
      .select('id, document_extractions(*)')
      .eq('session_id', sessionId)
      .eq('parse_status', 'done'),
  ])

  const session = sessionResult.data
  if (!session) {
    redirect('/dashboard')
  }

  const brand = session.brand as Brand | null
  const brandName = brand?.brand_name ?? ''
  const ftcSummary = brandName
    ? await findFtcBrandRecord(brandName, brand?.hq_name).catch(() => null)
    : null

  const flatExtractions: DocumentExtraction[] = []
  for (const doc of docsResult.data ?? []) {
    const exts = (doc.document_extractions ?? []) as DocumentExtraction[]
    for (const ext of exts) {
      if (ext.confidence !== 'not_found' && ext.extracted_value?.trim()) {
        flatExtractions.push(ext)
      }
    }
  }

  const typedQuestions = allQuestions.filter((q) => HUB_STEPS.has(q.step_number))
  const rawAnswers = (answersResult.data ?? []) as QuestionAnswer[]
  const typedAnswers = await syncFtcOfficialAnswersForSession({
    sessionId,
    ftc: ftcSummary,
    allQuestions,
    existingAnswers: rawAnswers,
  })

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

  if (!isQuickCheckCompleted && quick !== 'done' && hub !== '1') {
    redirect(`/session/${sessionId}/quick`)
  }

  const justCompletedStep = completed ? parseInt(completed, 10) : null
  const parsedPrevPct = prev_pct != null ? parseInt(prev_pct, 10) : null
  const parsedPrevScore = prev_score != null ? parseInt(prev_score, 10) : null

  return (
    <CategoryHubClient
      sessionId={sessionId}
      brand={brand ?? undefined}
      brandName={brandName}
      hqName={brand?.hq_name ?? ''}
      ftcSummary={ftcSummary}
      initialQuestions={typedQuestions}
      allQuestions={allQuestions}
      initialAnswers={typedAnswers}
      extractions={flatExtractions}
      justCompletedStep={justCompletedStep != null && !Number.isNaN(justCompletedStep) ? justCompletedStep : null}
      prevPct={parsedPrevPct != null && !Number.isNaN(parsedPrevPct) ? parsedPrevPct : null}
      prevScore={parsedPrevScore != null && !Number.isNaN(parsedPrevScore) ? parsedPrevScore : null}
      hasExistingReport={Boolean(reportResult.data)}
      showTeaser={quick === 'done'}
      newsSlot={
        brandName ? (
          <Suspense
            fallback={
              <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 mb-8 space-y-3 animate-pulse skeleton-delayed">
                <div className="h-4 w-32 bg-white/10 rounded" />
                <div className="h-10 bg-white/5 rounded-xl" />
                <div className="h-10 bg-white/5 rounded-xl" />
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
