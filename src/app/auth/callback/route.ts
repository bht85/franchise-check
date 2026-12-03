import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = await createSupabaseServerClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  // 로그인 성공 후 메인 대시보드로 이동
  // Vercel / Cloudflare Tunnel 등 프록시 환경에서 localhost로 튕기는 현상 방지
  const baseUrl = getRequestBaseUrl(request)

  return NextResponse.redirect(`${baseUrl}/dashboard`)
}
