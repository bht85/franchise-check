import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server'
import { checkRateLimit, isValidUuid, sanitizeFilename, verifySameOrigin } from '@/lib/security'
import type { DocumentType } from '@/types'

const ALLOWED_DOC_TYPES = new Set<DocumentType>([
  'disclosure_doc',
  'contract',
  'sales_estimate',
  'hq_material',
  'quote',
  'consultation_record',
  'other',
])

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rl = checkRateLimit(`doc-sign:${user.id}`, 15, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '업로드 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  let body: {
    session_id?: unknown
    doc_type?: unknown
    filename?: unknown
    file_size?: unknown
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  const sessionId = String(body.session_id ?? '').trim()
  const docType = String(body.doc_type ?? '').trim() as DocumentType
  const fileSize = Number(body.file_size ?? 0)
  const safeName = sanitizeFilename(String(body.filename ?? 'document.pdf'))
  const rawExt = safeName.split('.').pop()?.toLowerCase() ?? 'pdf'
  const ext = rawExt === 'jpg' || rawExt === 'jpeg' || rawExt === 'png' ? rawExt : 'pdf'

  if (!isValidUuid(sessionId) || !ALLOWED_DOC_TYPES.has(docType)) {
    return NextResponse.json({ error: '유효하지 않은 업로드 요청입니다.' }, { status: 400 })
  }
  if (!Number.isFinite(fileSize) || fileSize < 100 || fileSize > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json({ error: '파일 크기는 20MB 이하여야 합니다.' }, { status: 400 })
  }

  const [{ data: session }, { count: docCount }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('id, is_premium')
      .eq('id', sessionId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId),
  ])

  if (!session) return NextResponse.json({ error: '세션을 찾을 수 없습니다.' }, { status: 404 })
  if (!session.is_premium) {
    return NextResponse.json(
      { error: '창업 조건 입력 후 AI 서류 스캔 기능을 이용하실 수 있습니다.' },
      { status: 403 }
    )
  }
  if ((docCount ?? 0) >= 15) {
    return NextResponse.json(
      { error: '세션당 최대 15개의 문서까지만 업로드할 수 있습니다.' },
      { status: 400 }
    )
  }

  const filePath = `${user.id}/${sessionId}/${docType}_${Date.now()}_${nanoid(6)}.${ext}`
  const admin = createSupabaseAdminClient()
  const { data: signed, error: signErr } = await admin.storage
    .from('documents')
    .createSignedUploadUrl(filePath)

  if (signErr || !signed) {
    return NextResponse.json({ error: '업로드 URL 생성에 실패했습니다.' }, { status: 500 })
  }

  return NextResponse.json({
    signedUrl: signed.signedUrl,
    token: signed.token,
    filePath,
    safeFilename: safeName,
  })
}
