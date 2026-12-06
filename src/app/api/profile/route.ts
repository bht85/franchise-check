import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { preferences } = await req.json()

  const { data: existing } = await supabase
    .from('user_profiles')
    .select('preferences')
    .eq('user_id', user.id)
    .maybeSingle()

  const mergedPreferences = {
    ...((existing?.preferences as Record<string, unknown> | null) ?? {}),
    ...((preferences as Record<string, unknown> | null) ?? {}),
  }

  const { error } = await supabase
    .from('user_profiles')
    .upsert({ user_id: user.id, preferences: mergedPreferences }, { onConflict: 'user_id' })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
