import { NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'
import { checkRateLimit, isAdminUser, isValidUuid, verifySameOrigin } from '@/lib/security'

export const dynamic = 'force-dynamic'

// GET 요청으로는 절대 DB 상태를 변경하지 않음 (링크 프리패치·이미지 태그 CSRF 방지)
export async function GET(request: Request) {
  const baseUrl = getRequestBaseUrl(request)
  const { searchParams } = new URL(request.url)
  const sessionId = searchParams.get('sessionId')
  if (isValidUuid(sessionId)) {
    return NextResponse.redirect(new URL(`/session/${sessionId}/report`, baseUrl), 303)
  }
  return NextResponse.redirect(new URL('/pricing', baseUrl), 303)
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const baseUrl = getRequestBaseUrl(request)
  let sessionId = new URL(request.url).searchParams.get('sessionId')

  if (!sessionId) {
    const contentType = request.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      const body = (await request.json().catch(() => ({}))) as { sessionId?: string }
      sessionId = body.sessionId ?? null
    } else {
      const formData = await request.formData().catch(() => null)
      sessionId = (formData?.get('sessionId') as string | null) ?? null
    }
  }

  if (!isValidUuid(sessionId)) {
    return NextResponse.json({ error: '유효하지 않은 세션 ID입니다.' }, { status: 400 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const loginUrl = new URL('/login', baseUrl)
    loginUrl.searchParams.set('redirect_to', `/session/${sessionId}/report`)
    const res = NextResponse.redirect(loginUrl, 303)
    res.cookies.set('fc_post_login_redirect', `/session/${sessionId}/report`, {
      path: '/',
      maxAge: 600,
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    })
    return res
  }

  const rl = checkRateLimit(`checkout:${user.id}`, 10, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 }
    )
  }

  // 오픈 베타 무료 AI 스캔 안전 쿼터: 계정당 기본 3개 브랜드까지 무료 활성화 (API 비용 폭주 방지)
  const admin = createSupabaseAdminClient()
  const [{ data: targetSession }, { count: activePremiumCount }, { data: profile }] =
    await Promise.all([
      admin
        .from('brand_sessions')
        .select('id, is_premium')
        .eq('id', sessionId)
        .eq('user_id', user.id)
        .maybeSingle(),
      admin
        .from('brand_sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_premium', true),
      admin
        .from('user_profiles')
        .select('preferences')
        .eq('user_id', user.id)
        .maybeSingle(),
    ])

  if (!targetSession) {
    return NextResponse.json({ error: '권한이 없거나 세션을 찾을 수 없습니다.' }, { status: 403 })
  }

  if (targetSession.is_premium) {
    return NextResponse.redirect(new URL(`/session/${sessionId}/upload`, baseUrl), 303)
  }

  const isAdmin = isAdminUser(user.email)
  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const bonusCredits = Math.max(0, Number(prefs.premium_credits ?? 0))
  const FREE_AI_SCAN_BRAND_LIMIT = 3

  if (!isAdmin && (activePremiumCount ?? 0) >= FREE_AI_SCAN_BRAND_LIMIT && bonusCredits <= 0) {
    return NextResponse.redirect(
      new URL(`/session/${sessionId}/report?ai_quota=reached`, baseUrl),
      303
    )
  }

  if (!isAdmin && (activePremiumCount ?? 0) >= FREE_AI_SCAN_BRAND_LIMIT && bonusCredits > 0) {
    await admin.from('user_profiles').upsert(
      {
        user_id: user.id,
        preferences: {
          ...prefs,
          premium_credits: Math.max(bonusCredits - 1, 0),
        },
      },
      { onConflict: 'user_id' }
    )
  }

  const { error } = await admin
    .from('brand_sessions')
    .update({ is_premium: true })
    .eq('id', sessionId)
    .eq('user_id', user.id)

  if (error) {
    console.error('[checkout] Error updating session:', error)
    return NextResponse.json({ error: '세션 업데이트에 실패했습니다.' }, { status: 500 })
  }

  return NextResponse.redirect(new URL(`/session/${sessionId}/upload`, baseUrl), 303)
}
