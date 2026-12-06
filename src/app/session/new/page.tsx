import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import NewSessionClient from '@/components/session/NewSessionClient'
import { cookies } from 'next/headers'

export default async function NewSessionPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const [{ count }, { data: profile }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase
      .from('user_profiles')
      .select('preferences')
      .eq('user_id', user.id)
      .maybeSingle(),
  ])

  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const extraCredits = Number(prefs.extra_session_credits ?? 0)
  const cookieStore = await cookies()
  const hasPaidCookie = cookieStore.get('paid_for_new_session')?.value === 'true'

  if (count && count >= 1 && extraCredits <= 0 && !hasPaidCookie) {
    redirect('/pricing')
  }

  return <NewSessionClient />
}
