import { NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'
import { checkRateLimit, verifySameOrigin } from '@/lib/security'

export const dynamic = 'force-dynamic'

const MAX_BETA_UNSPENT_CREDITS = 6

// GET 요청으로는 절대 크레딧을 적립하지 않음 (Next.js Link 프리패치 및 GET CSRF 방지)
export async function GET(request: Request) {
  const baseUrl = getRequestBaseUrl(request)
  return NextResponse.redirect(new URL('/pricing', baseUrl), 303)
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const baseUrl = getRequestBaseUrl(request)
  let rawPlan = new URL(request.url).searchParams.get('plan')

  if (!rawPlan) {
    const contentType = request.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      const body = (await request.json().catch(() => ({}))) as { plan?: string }
      rawPlan = body.plan ?? null
    } else {
      const formData = await request.formData().catch(() => null)
      rawPlan = (formData?.get('plan') as string | null) ?? null
    }
  }

  const plan = rawPlan === 'bundle3' ? 'bundle3' : 'single'

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const loginUrl = new URL('/login', baseUrl)
    loginUrl.searchParams.set('redirect_to', '/pricing')
    const res = NextResponse.redirect(loginUrl, 303)
    res.cookies.set('fc_post_login_redirect', '/pricing', {
      path: '/',
      maxAge: 600,
      sameSite: 'lax',
      httpOnly: true,
    })
    return res
  }

  const rl = checkRateLimit(`checkout-new:${user.id}`, 6, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 }
    )
  }

  const admin = createSupabaseAdminClient()
  const { data: profile } = await admin
    .from('user_profiles')
    .select('preferences')
    .eq('user_id', user.id)
    .maybeSingle()

  const prevPrefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const prevExtra = Math.max(0, Number(prevPrefs.extra_session_credits ?? 0))
  const prevPrem = Math.max(0, Number(prevPrefs.premium_credits ?? 0))

  // 베타 체험 기간 동안 무한 루프 적립 남용 방지를 위해 미사용 보유 한도(최대 6회) 적용
  const addedSessions = plan === 'bundle3' ? 3 : 1
  const addedPremium = plan === 'bundle3' ? 3 : 0

  await admin.from('user_profiles').upsert(
    {
      user_id: user.id,
      preferences: {
        ...prevPrefs,
        extra_session_credits: Math.min(MAX_BETA_UNSPENT_CREDITS, prevExtra + addedSessions),
        premium_credits: Math.min(MAX_BETA_UNSPENT_CREDITS, prevPrem + addedPremium),
      },
    },
    { onConflict: 'user_id' }
  )

  return NextResponse.redirect(new URL('/session/new', baseUrl), 303)
}
