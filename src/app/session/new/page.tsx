import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import NewSessionClient from '@/components/session/NewSessionClient'

export default async function NewSessionPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?redirect_to=%2Fsession%2Fnew')
  }

  return <NewSessionClient />
}
