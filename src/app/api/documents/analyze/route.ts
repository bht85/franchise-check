import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import OpenAI from 'openai'
import {
  extractFromDocument,
  extractFromImageDocument,
  type DocumentExtractionResult,
} from '@/lib/document-parser/extractor'
import {
  checkRateLimit,
  detectVerifiedFileType,
  isAdminUser,
  isValidUuid,
  verifySameOrigin,
} from '@/lib/security'
import { PROMO_INFO } from '@/lib/operator-info'
import type { DocumentType } from '@/types'

export const maxDuration = 60

// POST /api/documents/analyze
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rl = checkRateLimit(`doc-analyze:${user.id}`, 6, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '짧은 시간 내 분석 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  let body: { document_id?: unknown }
  try {
    body = (await req.json()) as { document_id?: unknown }
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  const { document_id } = body

  if (!isValidUuid(document_id)) {
    return NextResponse.json({ error: '유효한 document_id가 필요합니다.' }, { status: 400 })
  }

  const { data: doc, error: docError } = await supabase
    .from('documents')
    .select('*, session:brand_sessions(user_id, is_premium)')
    .eq('id', document_id)
    .single()

  if (docError || !doc) {
    return NextResponse.json({ error: '문서를 찾을 수 없습니다.' }, { status: 404 })
  }

  const sessionData = doc.session as { user_id: string; is_premium?: boolean } | null
  if (sessionData?.user_id !== user.id || !sessionData?.is_premium) {
    return NextResponse.json({ error: '프리미엄 세션 권한이 필요합니다.' }, { status: 403 })
  }

  const storedPath = String(doc.file_path ?? '')
  if (!storedPath.startsWith(`${user.id}/`) || storedPath.includes('..')) {
    return NextResponse.json({ error: '잘못된 문서 경로입니다.' }, { status: 403 })
  }

  // 비정상 반복 호출 차단: 이미 분석 중인 동일 문서 중복 호출 방지
  if (doc.parse_status === 'processing') {
    return NextResponse.json(
      { error: '현재 해당 문서를 분석하고 있습니다. 완료될 때까지 잠시 기다려 주세요.' },
      { status: 409 }
    )
  }

  // 계정당 일일 AI 스캔 상한 체크 (무료 프로모션 남용 및 API 비용 폭주 방지)
  const isAdmin = isAdminUser(user.email)
  if (!isAdmin) {
    const since24hIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { data: userSessions } = await supabase
      .from('brand_sessions')
      .select('id')
      .eq('user_id', user.id)
    const userSessionIds = (userSessions ?? []).map((s) => s.id as string)
    if (userSessionIds.length > 0) {
      const { count: dailyCount } = await supabase
        .from('documents')
        .select('id', { count: 'exact', head: true })
        .in('session_id', userSessionIds)
        .in('parse_status', ['processing', 'done'])
        .neq('id', document_id)
        .gte('created_at', since24hIso)

      if ((dailyCount ?? 0) >= PROMO_INFO.dailyAiScanLimit) {
        return NextResponse.json(
          {
            error: `무료 프로모션 기간 중 AI 서류 스캔은 계정당 하루 최대 ${PROMO_INFO.dailyAiScanLimit}회까지 지원됩니다. 내일 다시 시도하거나 체크리스트 점검을 이용해 주세요.`,
            quotaExceeded: true,
            dailyLimit: PROMO_INFO.dailyAiScanLimit,
          },
          { status: 429 }
        )
      }
    }
  }

  await supabase
    .from('documents')
    .update({ parse_status: 'processing' })
    .eq('id', document_id)

  try {
    const { data: fileData, error: fileError } = await supabase.storage
      .from('documents')
      .download(storedPath)

    if (fileError || !fileData) {
      throw new Error('파일을 불러올 수 없습니다.')
    }

    const arrayBuffer = await fileData.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const verifiedType = detectVerifiedFileType(buffer)
    if (!verifiedType) {
      throw new Error('지원하지 않거나 손상된 파일 형식입니다.')
    }
    const imageMime = verifiedType.mime.startsWith('image/') ? verifiedType.mime : null

    let extractions: DocumentExtractionResult[] = []

    if (imageMime) {
      // 이미지(계약서 촬영본/캡처) → Vision 직접 추출
      const dataUrl = `data:${imageMime};base64,${buffer.toString('base64')}`
      extractions = await extractFromImageDocument(
        dataUrl,
        doc.doc_type as DocumentType,
        openai
      )
    } else {
      // PDF 텍스트 추출
      let text = ''
      try {
        const { PDFParse } = await import('pdf-parse')
        const parser = new PDFParse({ data: buffer })
        try {
          const pdfData = await parser.getText()
          text = pdfData.text
        } finally {
          await parser.destroy()
        }
      } catch {
        text = buffer
          .toString('utf-8')
          .replace(/[^\x20-\x7E\uAC00-\uD7A3\u3131-\u314E\u314F-\u3163]/g, ' ')
      }

      if (!text || text.trim().length < 50) {
        throw new Error(
          '스캔된 이미지형 PDF로 확인되어 텍스트를 바로 읽을 수 없습니다. 핵심 조항 페이지를 사진(JPG/PNG)이나 캡처 이미지로 업로드하시면 AI 비전으로 바로 분석됩니다.'
        )
      }

      extractions = await extractFromDocument(text, doc.doc_type as DocumentType, openai)
    }

    const insertData = extractions.map((e) => ({
      document_id,
      field_key: e.field_key,
      extracted_value: e.extracted_value,
      confidence: e.confidence,
      source_page: e.source_page,
      source_text: e.source_text,
    }))

    if (insertData.length > 0) {
      await supabase.from('document_extractions').delete().eq('document_id', document_id)
      const { error: insertError } = await supabase
        .from('document_extractions')
        .insert(insertData)

      if (insertError) throw new Error(insertError.message)
    }

    await supabase
      .from('documents')
      .update({ parse_status: 'done' })
      .eq('id', document_id)

    const detectedCount = extractions.filter((e) => e.confidence !== 'not_found').length

    return NextResponse.json({
      success: true,
      extraction_count: detectedCount,
      total_fields: extractions.length,
      extractions: extractions.filter((e) => e.confidence !== 'not_found'),
    })
  } catch (error) {
    await supabase
      .from('documents')
      .update({ parse_status: 'failed' })
      .eq('id', document_id)

    const rawMsg = error instanceof Error ? error.message : ''
    console.error('[api/documents/analyze] error:', rawMsg)
    const safeClientMsg =
      rawMsg.includes('스캔된 이미지형 PDF') ||
      rawMsg.includes('지원하지 않거나 손상된 파일') ||
      rawMsg.includes('파일을 불러올 수 없습니다')
        ? rawMsg
        : rawMsg.includes('AI_KEY_NOT_CONFIGURED')
        ? '이미지 AI 판독 서버 키가 아직 설정되지 않았습니다. 텍스트 PDF를 올리시거나 체크리스트 점검을 이용해 주세요.'
        : rawMsg.includes('AI_VISION_FAILED')
        ? '이미지 AI 판독에 실패했습니다. 글자가 선명한 이미지나 텍스트 PDF로 다시 시도해 주세요.'
        : '문서 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'

    return NextResponse.json({ error: safeClientMsg }, { status: 500 })
  }
}
