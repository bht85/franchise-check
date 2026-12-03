import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'

// GET /api/answers?session_id=...
export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { searchParams } = new URL(req.url)
  const sessionId = searchParams.get('session_id')
  if (!sessionId) {
    return NextResponse.json({ error: 'session_id 필수' }, { status: 400 })
  }

  const [sessionResult, answersResult] = await Promise.all([
    supabase.from('brand_sessions').select('id').eq('id', sessionId).eq('user_id', user.id).single(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
  ])

  if (!sessionResult.data) return NextResponse.json({ error: '세션 없음' }, { status: 404 })
  if (answersResult.error) return NextResponse.json({ error: answersResult.error.message }, { status: 500 })

  return NextResponse.json({ answers: answersResult.data })
}

// POST /api/answers — 답변 저장 (upsert)
export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const [{ data: { user } }, body] = await Promise.all([supabase.auth.getUser(), req.json()])
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { session_id, question_id, answer_value, answer_state, source_type } = body
  if (!session_id || !question_id || !answer_state) {
    return NextResponse.json({ error: '필수 파라미터 누락' }, { status: 400 })
  }

  // 세션 소유권 확인 후 답변 저장 (RLS도 user_id 검증을 이중 보장)
  const { data: session } = await supabase
    .from('brand_sessions')
    .select('id')
    .eq('id', session_id)
    .eq('user_id', user.id)
    .single()

  if (!session) return NextResponse.json({ error: '세션 없음' }, { status: 404 })

  const { data: answer, error } = await supabase
    .from('question_answers')
    .upsert(
      {
        session_id,
        question_id,
        answer_value,
        answer_state,
        source_type: source_type || null,
      },
      { onConflict: 'session_id, question_id' }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // 전체 활성 질문 수(캐시) + 답변된 수 병렬 계산 후 진행률 갱신
  const [activeQuestions, answeredResult] = await Promise.all([
    getCachedActiveQuestions(),
    supabase
      .from('question_answers')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', session_id)
      .neq('answer_state', 'not_checked'),
  ])

  const totalQuestions = activeQuestions.length
  if (totalQuestions > 0) {
    const pct = Math.min(100, Math.round(((answeredResult.count || 0) / totalQuestions) * 100))
    await supabase.from('brand_sessions').update({ completion_pct: pct }).eq('id', session_id)
  }

  return NextResponse.json({ answer })
}
