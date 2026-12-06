import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getRequestBaseUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const baseUrl = getRequestBaseUrl(request)
  const { searchParams } = new URL(request.url)
  const sessionId = searchParams.get('sessionId')

  if (!sessionId) {
    return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(`/session/${sessionId}/report`)}`, baseUrl)
    )
  }

  // 본인 소유 세션에 한해 프리미엄 잠금 해제 (현재 베타 체험 결제 모드)
  const { data, error } = await supabase
    .from('brand_sessions')
    .update({ is_premium: true })
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .select('id')

  if (error) {
    console.error('[checkout] Error updating session:', error)
    return NextResponse.json({ error: 'Failed to update session' }, { status: 500 })
  }

  if (!data || data.length === 0) {
    return NextResponse.json({ error: 'Session not found or permission denied' }, { status: 403 })
  }

  return NextResponse.redirect(new URL(`/session/${sessionId}/upload`, baseUrl))
}
