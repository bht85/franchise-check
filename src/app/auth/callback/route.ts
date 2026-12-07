import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = await createSupabaseServerClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  const baseUrl = getRequestBaseUrl(request)
  const cookieStore = await cookies()
  const savedTarget = cookieStore.get('fc_post_login_redirect')?.value
  const safePath =
    savedTarget && savedTarget.startsWith('/') && !savedTarget.startsWith('//')
      ? savedTarget
      : '/dashboard'

  const response = NextResponse.redirect(`${baseUrl}${safePath}`)
  if (savedTarget) {
    response.cookies.delete('fc_post_login_redirect')
  }
  return response
}
