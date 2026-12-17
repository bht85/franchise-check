import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: '새 브랜드 검증 시작 | 가맹검증',
  robots: { index: false, follow: false },
}
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { isFounderProfileComplete } from '@/lib/user-matching'
import NewSessionClient from '@/components/session/NewSessionClient'

export default async function NewSessionPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?redirect_to=%2Fsession%2Fnew')
  }

  const isAdmin = isAdminUser(user.email)
  const admin = createSupabaseAdminClient()
  const [{ count }, { data: profile }] = await Promise.all([
    admin
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id),
    admin
      .from('user_profiles')
      .select('preferences')
      .eq('user_id', user.id)
      .maybeSingle(),
  ])

  const prefs = (profile?.preferences as Record<string, unknown> | null) ?? {}
  const profileComplete = isAdmin || isFounderProfileComplete(prefs)

  return (
    <NewSessionClient
      isAdmin={isAdmin}
      sessionCount={count ?? 0}
      profileComplete={profileComplete}
      initialPrefs={prefs}
    />
  )
}
