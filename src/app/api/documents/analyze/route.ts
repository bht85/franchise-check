import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import OpenAI from 'openai'
import {
  extractFromDocument,
  extractFromImageDocument,
  type DocumentExtractionResult,
} from '@/lib/document-parser/extractor'
import type { DocumentType } from '@/types'

export const maxDuration = 60

function detectImageMime(filePath: string, blobType?: string): string | null {
  if (blobType && blobType.startsWith('image/')) return blobType
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  return null
}

// POST /api/documents/analyze
export async function POST(req: NextRequest) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { document_id } = body

  if (!document_id) {
    return NextResponse.json({ error: 'document_id 필수' }, { status: 400 })
  }

  const { data: doc, error: docError } = await supabase
    .from('documents')
    .select('*, session:brand_sessions(user_id)')
    .eq('id', document_id)
    .single()

  if (docError || !doc) {
    return NextResponse.json({ error: '문서를 찾을 수 없습니다.' }, { status: 404 })
  }

  const sessionData = doc.session as { user_id: string } | null
  if (sessionData?.user_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  await supabase
    .from('documents')
    .update({ parse_status: 'processing' })
    .eq('id', document_id)

  try {
    const { data: fileData, error: fileError } = await supabase.storage
      .from('documents')
      .download(doc.file_path as string)

    if (fileError || !fileData) {
      throw new Error('파일을 불러올 수 없습니다.')
    }

    const arrayBuffer = await fileData.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const imageMime = detectImageMime(String(doc.file_path), fileData.type)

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

    await supabase.from('document_extractions').delete().eq('document_id', document_id)

    const insertData = extractions.map((e) => ({
      document_id,
      field_key: e.field_key,
      extracted_value: e.extracted_value,
      confidence: e.confidence,
      source_page: e.source_page,
      source_text: e.source_text,
    }))

    const { error: insertError } = await supabase
      .from('document_extractions')
      .insert(insertData)

    if (insertError) throw new Error(insertError.message)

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

    return NextResponse.json(
      { error: error instanceof Error ? error.message : '분석 중 오류가 발생했습니다.' },
      { status: 500 }
    )
  }
}
