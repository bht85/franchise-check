import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/security'
import { PROMO_INFO } from '@/lib/operator-info'
import DocumentUploadClient from '@/components/documents/DocumentUploadClient'
import type { DocumentType, DocumentExtraction } from '@/types'

export const dynamic = 'force-dynamic'

function compute24hAgoIso(): string {
  return new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
}

interface Props {
  params: Promise<{ sessionId: string }>
}

export default async function UploadPage({ params }: Props) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const userId = user.id

  const { sessionId } = await params

  const [{ data: session }, { data: existingDocs }, { data: userSessions }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('id, user_id, status, is_premium, created_at, updated_at, brand:brands(brand_name)')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    supabase
      .from('documents')
      .select('id, doc_type, original_filename, parse_status, created_at, document_extractions(confidence)')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false }),
    supabase.from('brand_sessions').select('id').eq('user_id', userId),
  ])

  if (!session) redirect('/dashboard')

  if (!session.is_premium) {
    redirect(`/session/${sessionId}/report`)
  }

  const isAdmin = isAdminUser(user.email)
  const dailyLimit = PROMO_INFO.dailyAiScanLimit
  let dailyUsed = 0
  if (!isAdmin && userSessions && userSessions.length > 0) {
    const since24hIso = compute24hAgoIso()
    const { count } = await supabase
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .in(
        'session_id',
        userSessions.map((s) => s.id as string)
      )
      .in('parse_status', ['processing', 'done'])
      .gte('created_at', since24hIso)
    dailyUsed = count ?? 0
  }
  const remainingCount = isAdmin ? dailyLimit : Math.max(dailyLimit - dailyUsed, 0)

  // doc_type별 가장 최근 업로드 문서 복원
  const latestMap = new Map<
    DocumentType,
    {
      documentId: string
      docType: DocumentType
      filename: string
      status: 'uploaded' | 'analyzing' | 'done' | 'error'
      extractionCount?: number
    }
  >()

  for (const d of existingDocs ?? []) {
    const dt = d.doc_type as DocumentType
    if (latestMap.has(dt)) continue
    const exts = ((d.document_extractions as Array<Pick<DocumentExtraction, 'confidence'>> | null) ?? []).filter(
      (e) => e.confidence !== 'not_found'
    )
    latestMap.set(dt, {
      documentId: d.id as string,
      docType: dt,
      filename: d.original_filename as string,
      status:
        d.parse_status === 'done'
          ? 'done'
          : d.parse_status === 'failed'
          ? 'error'
          : 'analyzing',
      extractionCount: exts.length,
    })
  }

  return (
    <DocumentUploadClient
      sessionId={sessionId}
      remainingCount={remainingCount}
      dailyLimit={dailyLimit}
      isAdmin={isAdmin}
      initialUploads={Array.from(latestMap.values())}
    />
  )
}
