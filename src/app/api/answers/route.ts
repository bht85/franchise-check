import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCachedActiveQuestions } from '@/lib/supabase/queries'
import { checkRateLimit, isValidUuid, verifySameOrigin } from '@/lib/security'
import type { AnswerState, QuestionAnswer, SourceType } from '@/types'
import { QuestionEngine } from '@/lib/question-engine'
import { HUB_CATEGORY_STEPS } from '@/lib/session-readiness'

const ALLOWED_STATES = new Set<AnswerState>(['confirmed', 'not_checked', 'unknown'])
const ALLOWED_SOURCES = new Set<SourceType>([
  'hq_verbal',
  'hq_sms',
  'hq_email',
  'hq_document',
  'disclosure_doc',
  'contract',
  'actual_owner',
  'self_verified',
  'other',
])

// GET /api/answers?session_id=...
export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const rl = checkRateLimit(`answers-get:${user.id}`, 90, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const { searchParams } = new URL(req.url)
  const sessionId = searchParams.get('session_id')
  if (!isValidUuid(sessionId)) {
    return NextResponse.json({ error: '유효한 session_id가 필요합니다.' }, { status: 400 })
  }

  const [sessionResult, answersResult] = await Promise.all([
    supabase.from('brand_sessions').select('id').eq('id', sessionId).eq('user_id', user.id).single(),
    supabase.from('question_answers').select('*').eq('session_id', sessionId),
  ])

  if (!sessionResult.data) return NextResponse.json({ error: '세션 없음' }, { status: 404 })
  if (answersResult.error) {
    return NextResponse.json({ error: '답변 조회 중 오류가 발생했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ answers: answersResult.data })
}

// POST /api/answers - 답변 저장 (upsert)
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const [
    {
      data: { user },
    },
    body,
    activeQuestions,
  ] = await Promise.all([
    supabase.auth.getUser(),
    req.json().catch(() => null),
    getCachedActiveQuestions(),
  ])
  if (!user) return new Response('Unauthorized', { status: 401 })

  const rl = checkRateLimit(`answers:${user.id}`, 120, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '저장 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 }
    )
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  const { session_id, question_id, answer_value, answer_state, source_type } = body as {
    session_id?: unknown
    question_id?: unknown
    answer_value?: unknown
    answer_state?: AnswerState
    source_type?: SourceType | null
  }

  if (
    !isValidUuid(session_id) ||
    !isValidUuid(question_id) ||
    !answer_state ||
    !ALLOWED_STATES.has(answer_state)
  ) {
    return NextResponse.json({ error: '유효하지 않은 답변 파라미터입니다.' }, { status: 400 })
  }

  const serializedValue = JSON.stringify(answer_value ?? null)
  if (serializedValue.length > 2000) {
    return NextResponse.json({ error: '답변 길이가 허용 범위를 초과했습니다.' }, { status: 400 })
  }

  const safeSource: SourceType | null =
    source_type && ALLOWED_SOURCES.has(source_type) ? source_type : null

  // 1단계 병렬 조회: 세션 소유권·현재 진행률 확인 + 기존 응답 완료 문항 ID 목록 조회
  const [{ data: session }, existingAnsweredResult] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('id, completion_pct')
      .eq('id', session_id)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('question_answers')
      .select('*')
      .eq('session_id', session_id),
  ])

  if (!session) return NextResponse.json({ error: '세션 없음' }, { status: 404 })

  const existingAnswers = (existingAnsweredResult.data ?? []) as QuestionAnswer[]
  const answersMap: Record<string, QuestionAnswer> = {}
  for (const row of existingAnswers) {
    answersMap[row.question_id] = row
  }
  const nowIso = new Date().toISOString()
  answersMap[String(question_id)] = {
    ...(answersMap[String(question_id)] ?? {}),
    id: answersMap[String(question_id)]?.id ?? 'pending',
    session_id: String(session_id),
    question_id: String(question_id),
    answer_value: typeof answer_value === 'string' ? answer_value.slice(0, 500) : (answer_value as string | number | boolean | null),
    answer_state,
    source_type: safeSource,
    updated_at: nowIso,
    created_at: answersMap[String(question_id)]?.created_at ?? nowIso,
  }

  const hubQuestions = activeQuestions.filter((q) => q.is_active && HUB_CATEGORY_STEPS.has(q.step_number))
  const activeQueue = new QuestionEngine({ questions: hubQuestions, answers: answersMap }).buildQueue()
  const answeredInQueue = activeQueue.filter((q) => {
    const a = answersMap[q.id]
    return a && a.answer_state !== 'not_checked'
  }).length
  const totalQuestions = activeQueue.length
  const nextPct =
    totalQuestions > 0
      ? Math.min(100, Math.round((answeredInQueue / totalQuestions) * 100))
      : session.completion_pct

  // 2단계 병렬 쓰기: 답변 upsert + (진행률이 실제로 바뀐 경우에만) 세션 진행률 갱신
  const [upsertRes] = await Promise.all([
    supabase
      .from('question_answers')
      .upsert(
        {
          session_id,
          question_id,
          answer_value: typeof answer_value === 'string' ? answer_value.slice(0, 500) : answer_value,
          answer_state,
          source_type: safeSource,
        },
        { onConflict: 'session_id, question_id' }
      )
      .select()
      .single(),
    nextPct !== session.completion_pct
      ? supabase.from('brand_sessions').update({ completion_pct: nextPct }).eq('id', session_id)
      : Promise.resolve(null),
  ])

  if (upsertRes.error) {
    return NextResponse.json({ error: '답변 저장 중 오류가 발생했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ answer: upsertRes.data, completion_pct: nextPct })
}
