import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'
import { checkRateLimit, getClientIp, verifySameOrigin } from '@/lib/security'

export const dynamic = 'force-dynamic'

// 브랜드 검증이 무제한 무료로 개방되어 별도 과금 없이 새 검증 화면으로 안내
export async function GET(request: Request) {
  const baseUrl = getRequestBaseUrl(request)
  return NextResponse.redirect(new URL('/session/new', baseUrl), 303)
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }
  const ip = getClientIp(request)
  const rl = checkRateLimit(`checkout-new:${ip}`, 20, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const baseUrl = getRequestBaseUrl(request)
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const loginUrl = new URL('/login', baseUrl)
    loginUrl.searchParams.set('redirect_to', '/session/new')
    const res = NextResponse.redirect(loginUrl, 303)
    res.cookies.set('fc_post_login_redirect', '/session/new', {
      path: '/',
      maxAge: 600,
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    })
    return res
  }

  return NextResponse.redirect(new URL('/session/new', baseUrl), 303)
}
