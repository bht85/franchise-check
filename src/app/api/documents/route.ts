import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  detectVerifiedFileType,
  isValidUuid,
  sanitizeFilename,
  verifySameOrigin,
} from '@/lib/security'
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
const MAX_DOCS_PER_SESSION = 15

// POST /api/documents - PDF 및 촬영 이미지 업로드 (매직바이트·권한·경로 조작 검증)
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const userId = user.id

  const rl = checkRateLimit(`doc-upload:${userId}`, 12, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '업로드 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const contentType = req.headers.get('content-type') ?? ''

  // 대용량(4MB 초과 ~ 20MB) Signed Upload 완료 후 메타데이터 등록 경로
  if (contentType.includes('application/json')) {
    let body: {
      session_id?: unknown
      doc_type?: unknown
      file_path?: unknown
      original_filename?: unknown
    }
    try {
      body = (await req.json()) as typeof body
    } catch {
      return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
    }

    const sessionId = String(body.session_id ?? '').trim()
    const docType = String(body.doc_type ?? '').trim() as DocumentType
    const filePath = String(body.file_path ?? '').trim()
    const safeOriginalName = sanitizeFilename(String(body.original_filename ?? 'document.pdf'))

    if (
      !isValidUuid(sessionId) ||
      !ALLOWED_DOC_TYPES.has(docType) ||
      !filePath.startsWith(`${userId}/${sessionId}/`) ||
      filePath.includes('..')
    ) {
      return NextResponse.json({ error: '유효하지 않은 문서 등록 요청입니다.' }, { status: 400 })
    }

    const [{ data: session }, { count: docCount }] = await Promise.all([
      supabase
        .from('brand_sessions')
        .select('id, is_premium')
        .eq('id', sessionId)
        .eq('user_id', userId)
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
    if ((docCount ?? 0) >= MAX_DOCS_PER_SESSION) {
      return NextResponse.json(
        { error: `세션당 최대 ${MAX_DOCS_PER_SESSION}개의 문서까지만 업로드할 수 있습니다.` },
        { status: 400 }
      )
    }

    // Storage에 올라간 실제 바이너리 매직바이트 검증 (위변조 파일 즉시 삭제)
    const { data: storedBlob, error: dlErr } = await supabase.storage
      .from('documents')
      .download(filePath)
    if (dlErr || !storedBlob) {
      return NextResponse.json({ error: '업로드된 파일을 확인할 수 없습니다.' }, { status: 400 })
    }
    const buffer = Buffer.from(await storedBlob.arrayBuffer())
    if (buffer.length < 100 || buffer.length > MAX_FILE_SIZE_BYTES || !detectVerifiedFileType(buffer)) {
      await supabase.storage.from('documents').remove([filePath]).catch(() => null)
      return NextResponse.json(
        { error: '정상적인 PDF, JPG 또는 PNG 파일(20MB 이하)만 업로드할 수 있습니다.' },
        { status: 400 }
      )
    }

    const { data: document, error: dbError } = await supabase
      .from('documents')
      .insert({
        session_id: sessionId,
        doc_type: docType,
        file_path: filePath,
        original_filename: safeOriginalName,
        parse_status: 'pending',
      })
      .select()
      .single()

    if (dbError) {
      await supabase.storage.from('documents').remove([filePath]).catch(() => null)
      return NextResponse.json({ error: '문서 기록 저장 중 오류가 발생했습니다.' }, { status: 500 })
    }

    return NextResponse.json({ document }, { status: 201 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const sessionId = String(formData.get('session_id') ?? '').trim()
  const docType = String(formData.get('doc_type') ?? '').trim() as DocumentType

  if (!file || !isValidUuid(sessionId) || !ALLOWED_DOC_TYPES.has(docType)) {
    return NextResponse.json({ error: '유효하지 않은 업로드 요청입니다.' }, { status: 400 })
  }

  // 세션 소유권 + 프리미엄 잠금 해제 여부 + 세션당 최대 업로드 개수 병렬 검증
  const [{ data: session }, { count: docCount }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('id, is_premium')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single(),
    supabase
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId),
  ])

  if (!session) return NextResponse.json({ error: '세션을 찾을 수 없습니다.' }, { status: 404 })
  if (!session.is_premium) {
    return NextResponse.json(
      { error: '프리미엄 AI 서류 스캔 이용권이 필요한 기능입니다.' },
      { status: 403 }
    )
  }
  if ((docCount ?? 0) >= MAX_DOCS_PER_SESSION) {
    return NextResponse.json(
      { error: `세션당 최대 ${MAX_DOCS_PER_SESSION}개의 문서까지만 업로드할 수 있습니다.` },
      { status: 400 }
    )
  }

  // 파일 크기 제한 (100B ~ 20MB)
  if (file.size < 100 || file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json({ error: '파일 크기는 20MB 이하여야 합니다.' }, { status: 400 })
  }

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // 클라이언트 MIME 헤더 위조 차단: 실제 바이너리 매직바이트로만 확장자·타입 결정
  const verifiedType = detectVerifiedFileType(buffer)
  if (!verifiedType) {
    return NextResponse.json(
      { error: '정상적인 PDF, JPG 또는 PNG 파일만 업로드할 수 있습니다.' },
      { status: 400 }
    )
  }

  const filePath = `${userId}/${sessionId}/${docType}_${Date.now()}_${nanoid(6)}.${verifiedType.ext}`
  const safeOriginalName = sanitizeFilename(file.name)

  const { error: storageError } = await supabase.storage
    .from('documents')
    .upload(filePath, buffer, {
      contentType: verifiedType.mime,
      upsert: false,
    })

  if (storageError) {
    return NextResponse.json({ error: '파일 저장 중 오류가 발생했습니다.' }, { status: 500 })
  }

  const { data: document, error: dbError } = await supabase
    .from('documents')
    .insert({
      session_id: sessionId,
      doc_type: docType,
      file_path: filePath,
      original_filename: safeOriginalName,
      parse_status: 'pending',
    })
    .select()
    .single()

  if (dbError) {
    // DB insert 실패 시 이미 올라간 Storage 고아 파일 즉시 롤백 정리
    await supabase.storage.from('documents').remove([filePath]).catch(() => null)
    return NextResponse.json({ error: '문서 기록 저장 중 오류가 발생했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ document }, { status: 201 })
}
