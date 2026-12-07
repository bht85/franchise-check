import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'
import { verifySameOrigin } from '@/lib/security'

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
    })
    return res
  }

  return NextResponse.redirect(new URL('/session/new', baseUrl), 303)
}
