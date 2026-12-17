import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'
import { sanitizeRedirectPath } from '@/lib/security'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = await createSupabaseServerClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  const baseUrl = getRequestBaseUrl(request)
  const cookieStore = await cookies()
  const nextParam = requestUrl.searchParams.get('next')
  const savedTarget = cookieStore.get('fc_post_login_redirect')?.value
  const safePath = sanitizeRedirectPath(nextParam || savedTarget, '/dashboard')

  const response = NextResponse.redirect(`${baseUrl}${safePath}`)
  if (savedTarget) {
    response.cookies.delete('fc_post_login_redirect')
  }
  if (code) {
    response.cookies.set('fc_just_logged_in', '1', {
      path: '/',
      maxAge: 120,
      sameSite: 'lax',
      httpOnly: false,
    })
  }
  return response
}
