import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server'
import { checkRateLimit, getClientIp, sanitizeText, verifySameOrigin } from '@/lib/security'
import type { FunnelEventName } from '@/lib/analytics'

const ALLOWED_EVENTS = new Set<FunnelEventName>([
  'brand_search',
  'brand_view',
  'compare_add',
  'calculator_complete',
  'login_click',
  'login_complete',
  'condition_complete',
  'verification_start',
  'verification_complete',
  'report_generated',
  'lead_apply',
])

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const ip = getClientIp(req)
  const rl = checkRateLimit(`funnel-event:${ip}`, 120, 60_000)
  if (!rl.allowed) {
    return NextResponse.json({ ok: true, throttled: true }, { status: 202 })
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const eventName = String(body.event ?? '').trim() as FunnelEventName
  if (!ALLOWED_EVENTS.has(eventName)) {
    return NextResponse.json({ error: 'Unsupported event' }, { status: 400 })
  }

  let userId: string | null = null
  try {
    const supabase = await createSupabaseServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    userId = user?.id ?? null
  } catch {
    userId = null
  }

  const props = {
    path: sanitizeText(body.path, 160),
    brand_name: sanitizeText(body.brand_name, 80) || null,
    channel: sanitizeText(body.channel, 40) || null,
    lead_type: sanitizeText(body.lead_type, 40) || null,
    query: sanitizeText(body.query, 80) || null,
    category: sanitizeText(body.category, 60) || null,
    tool_tab: sanitizeText(body.tool_tab, 40) || null,
    session_id: sanitizeText(body.session_id, 60) || null,
    utm_source: sanitizeText(body.utm_source, 80) || null,
    utm_medium: sanitizeText(body.utm_medium, 80) || null,
    utm_campaign: sanitizeText(body.utm_campaign, 100) || null,
    utm_content: sanitizeText(body.utm_content, 100) || null,
    utm_term: sanitizeText(body.utm_term, 100) || null,
  }

  // Vercel Logs에서 실시간 퍼널·UTM 관측 가능하도록 구조화 로그 남김
  console.info(
    JSON.stringify({
      type: 'FUNNEL_EVENT',
      event: eventName,
      user_id: userId,
      ...props,
      ts: new Date().toISOString(),
    })
  )

  // funnel_events 테이블이 배포된 경우 DB에도 누적 저장 (미생성 시에도 실패 전파 금지)
  try {
    const admin = createSupabaseAdminClient()
    await admin.from('funnel_events').insert({
      event_name: eventName,
      user_id: userId,
      path: props.path,
      brand_name: props.brand_name,
      channel: props.channel,
      lead_type: props.lead_type,
      utm_source: props.utm_source,
      utm_medium: props.utm_medium,
      utm_campaign: props.utm_campaign,
      metadata: {
        query: props.query,
        category: props.category,
        tool_tab: props.tool_tab,
        session_id: props.session_id,
        utm_content: props.utm_content,
        utm_term: props.utm_term,
      },
    })
  } catch {
    // 테이블 미적용 상태에서도 요청 차단 없음
  }

  return NextResponse.json({ ok: true })
}
