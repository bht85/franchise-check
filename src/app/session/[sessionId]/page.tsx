export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { QuestionEngine } from '@/lib/question-engine'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import CategoryHubClient from '@/components/survey/CategoryHubClient'
import type { QuestionAnswer } from '@/types'

interface Props {
  params: Promise<{ sessionId: string }>
  searchParams: Promise<{ completed?: string; quick?: string }>
}

const HUB_STEPS = new Set([1, 3, 4, 5, 6, 7])

async function getLatestNews(brandName: string) {
  if (!brandName) return []
  try {
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(brandName)}&hl=ko&gl=KR&ceid=KR:ko`,
      {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(2000),
      }
    )
    if (!res.ok) return []
    const text = await res.text()

    const items: Array<{ title: string; link: string; date: string }> = []
    const itemRegex =
      /<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<link>(.*?)<\/link>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g

    let match
    const seenWords = new Set<string>()

    while ((match = itemRegex.exec(text)) !== null && items.length < 3) {
      const title = match[1].replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1').replace(/ - .*$/, '')
      const link = match[2]

      const words = title.split(/\s+/).filter((w) => w.length > 1)
      const overlap = words.filter((w) => seenWords.has(w)).length
      if (words.length > 0 && overlap / words.length > 0.4) {
        continue
      }
      words.forEach((w) => seenWords.add(w))

      const d = new Date(match[3])
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`

      items.push({ title, link, date: dateStr })
    }
    return items
  } catch {
    return []
  }
}

export default async function SessionHubPage({ params, searchParams }: Props) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, { sessionId }, { completed, quick }] = await Promise.all([
    supabase.auth.getUser(),
    params,
    searchParams,
  ])

  if (!user) redirect('/login')
  const userId = user.id

  // 세션, 마스터 질문(캐시), 기존 답변을 병렬 조회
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
  const latestNews = await getLatestNews(brand?.brand_name ?? '')

  return (
    <CategoryHubClient
      sessionId={sessionId}
      brandName={brand?.brand_name ?? ''}
      hqName={brand?.hq_name ?? ''}
      initialQuestions={typedQuestions}
      initialAnswers={typedAnswers}
      justCompletedStep={Number.isNaN(justCompletedStep) ? null : justCompletedStep}
      latestNews={latestNews}
      showTeaser={quick === 'done'}
    />
  )
}
