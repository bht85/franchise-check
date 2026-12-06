import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import DocumentUploadClient from '@/components/documents/DocumentUploadClient'
import type { DocumentType, ReportData, DocumentExtraction } from '@/types'

export const dynamic = 'force-dynamic'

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

  const [{ data: session }, { data: report }, { data: existingDocs }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('id, user_id, status, is_premium, created_at, updated_at, brand:brands(brand_name)')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    supabase
      .from('reports')
      .select('report_data')
      .eq('session_id', sessionId)
      .maybeSingle(),
    supabase
      .from('documents')
      .select('id, doc_type, original_filename, parse_status, created_at, document_extractions(confidence)')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false }),
  ])

  if (!session) redirect('/dashboard')

  if (!session.is_premium) {
    redirect(`/session/${sessionId}/report`)
  }

  const reportData = (report?.report_data ?? null) as Partial<ReportData> | null
  const usedCount = reportData?.reanalysis_count ?? 0
  const remainingCount = Math.max(5 - usedCount, 0)

  const baseDateStr =
    reportData?.premium_started_at ?? session.updated_at ?? session.created_at
  const expiryDateObj = new Date(baseDateStr)
  expiryDateObj.setDate(expiryDateObj.getDate() + 7)
  const formattedExpiryDate = `${expiryDateObj.getFullYear()}년 ${expiryDateObj.getMonth() + 1}월 ${expiryDateObj.getDate()}일`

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
      expiryDate={formattedExpiryDate}
      initialUploads={Array.from(latestMap.values())}
    />
  )
}
