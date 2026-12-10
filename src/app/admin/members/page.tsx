export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { loadAdminSnapshot } from '@/lib/admin-data'
import AdminMembersClient from '@/components/admin/AdminMembersClient'

export default async function AdminMembersPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  if (!isAdminUser(user.email)) redirect('/dashboard')

  const snapshot = await loadAdminSnapshot()

  return (
    <AdminMembersClient
      members={snapshot.members}
      capitalBuckets={snapshot.capitalBuckets}
      leadCount={snapshot.allLeads.length}
      topBrands={snapshot.topBrands}
      anonStats={snapshot.anonStats}
    />
  )
}
