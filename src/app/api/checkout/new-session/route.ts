import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const baseUrl = getRequestBaseUrl(request)
  const { searchParams } = new URL(request.url)
  const plan = searchParams.get('plan') === 'bundle3' ? 'bundle3' : 'single'

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(new URL('/login?next=/pricing', baseUrl))
  }

  // 베타 체험 결제: 선택한 플랜(단건 +1회 / 3브랜드 비교 올인원 패스 +3회 & 프리미엄 3회) 적립
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('preferences')
    .eq('user_id', user.id)
    .maybeSingle()

  const prevPrefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const prevExtra = Number(prevPrefs.extra_session_credits ?? 0)
  const prevPrem = Number(prevPrefs.premium_credits ?? 0)

  const addedSessions = plan === 'bundle3' ? 3 : 1
  const addedPremium = plan === 'bundle3' ? 3 : 0

  await supabase.from('user_profiles').upsert(
    {
      user_id: user.id,
      preferences: {
        ...prevPrefs,
        extra_session_credits: prevExtra + addedSessions,
        premium_credits: prevPrem + addedPremium,
      },
    },
    { onConflict: 'user_id' }
  )

  const cookieStore = await cookies()
  cookieStore.set('paid_for_new_session', 'true', { maxAge: 60 * 30, path: '/', httpOnly: true })

  return NextResponse.redirect(new URL('/session/new', baseUrl))
}
