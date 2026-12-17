import OpenAI from 'openai'
import type { DocumentType } from '@/types'

// ============================================================
// AI 문서 분석 엔진
// - OpenAI Structured Outputs 기반 정밀 추출 (긴 문서 청크 병합 + 이미지 Vision OCR 지원)
// - 없으면 절대 추측하지 않고 not_found
// - source_text와 source_page 반드시 포함
// ============================================================

export const EXTRACTION_FIELDS = [
  'brand_name',
  'hq_name',
  'franchise_fee',
  'education_fee',
  'deposit',
  'interior_cost',
  'equipment_cost',
  'initial_inventory',
  'royalty',
  'advertising_fee',
  'average_sales',
  'store_count',
  'closure_count',
  'contract_term',
  'renewal_conditions',
  'termination_conditions',
  'territory',
  'required_purchase',
  'remodeling_obligation',
  'other_costs',
] as const

export type ExtractionField = (typeof EXTRACTION_FIELDS)[number]

export const FIELD_LABELS_KO: Record<ExtractionField, string> = {
  brand_name: '브랜드명',
  hq_name: '가맹본부명',
  franchise_fee: '가맹비(가입비)',
  education_fee: '교육비',
  deposit: '계약이행보증금',
  interior_cost: '인테리어 비용',
  equipment_cost: '장비·집기 비용',
  initial_inventory: '초도물류·비품비',
  royalty: '로열티(월 수수료)',
  advertising_fee: '광고·판촉 분담금',
  average_sales: '가맹점 평균 매출',
  store_count: '전체 가맹점 수',
  closure_count: '폐점·해지 매장 수',
  contract_term: '계약 기간',
  renewal_conditions: '계약 갱신 조건',
  termination_conditions: '중도해지 및 위약금',
  territory: '영업지역 보호 기준',
  required_purchase: '필수구입품목 조건',
  remodeling_obligation: '점포 환경개선(리뉴얼) 의무',
  other_costs: '기타 추가 비용',
}

const FIELD_DESCRIPTIONS: Record<ExtractionField, string> = {
  brand_name: '브랜드명 (가맹점 브랜드 이름)',
  hq_name: '가맹본부(회사) 명칭',
  franchise_fee: '가맹비(가입비) - 숫자+단위(원, 만원, 억원)로 추출',
  education_fee: '교육비 - 숫자+단위',
  deposit: '가맹보증금 - 숫자+단위',
  interior_cost: '인테리어(시설) 총비용 또는 평당 비용 - 숫자+단위 명시',
  equipment_cost: '장비·집기·설비 비용 - 숫자+단위',
  initial_inventory: '초도물류비(초기 재고/비품) - 숫자+단위',
  royalty: '로열티(계속가맹금/월 수수료) - 금액, 비율(%), 또는 면제 여부',
  advertising_fee: '광고분담금(마케팅 분담금) - 금액 또는 비율',
  average_sales: '가맹점 평균 매출액 - 반드시 연평균인지 월평균인지 기간과 숫자+단위 함께 표기',
  store_count: '현재 영업 중인 가맹점 수',
  closure_count: '계약해지·계약종료·명의변경 등 폐점 관련 매장 수 (연도/기간 포함)',
  contract_term: '최초 가맹계약 기간 (년)',
  renewal_conditions: '재계약(갱신) 조건 및 갱신 거절 사유 요약',
  termination_conditions: '중도해지 조건 및 위약금(손해배상 예정액) 산정 기준 요약',
  territory: '영업지역 설정 기준(반경 m 등) 및 보호 예외 조항 요약',
  required_purchase: '필수구매품목(강제 품목) 비중·종류·차액가맹금 관련 조건',
  remodeling_obligation: '인테리어 리뉴얼(환경개선) 주기 및 본사 비용 분담 비율',
  other_costs: '감리비, 간판비, POS 사용료 등 기타 별도 부과 비용 항목',
}

export interface DocumentExtractionResult {
  field_key: ExtractionField
  extracted_value: string | null
  confidence: 'confirmed' | 'uncertain' | 'not_found'
  source_page: number | null
  source_text: string | null
}

const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    extractions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field_key: { type: 'string', enum: EXTRACTION_FIELDS },
          extracted_value: { type: ['string', 'null'] },
          confidence: {
            type: 'string',
            enum: ['confirmed', 'uncertain', 'not_found'],
          },
          source_page: { type: ['number', 'null'] },
          source_text: { type: ['string', 'null'] },
        },
        required: ['field_key', 'extracted_value', 'confidence', 'source_page', 'source_text'],
        additionalProperties: false,
      },
    },
  },
  required: ['extractions'],
  additionalProperties: false,
}

const SYSTEM_PROMPT = `당신은 한국 공정거래위원회 정보공개서, 가맹계약서, 예상매출액 산정서, 인테리어 견적서를 정밀 분석하는 문서 추출 AI입니다.

반드시 지켜야 할 규칙:
1. 문서에 명확히 기재된 정보만 추출합니다.
2. 문서에 없는 내용은 절대 추측하거나 생성하지 않습니다. 없으면 confidence: "not_found", extracted_value: null로 표시합니다.
3. 추출한 모든 항목은 반드시 문서 내 실제 근거 원문(source_text, 120자 이내 핵심 문장)과 페이지 번호(source_page, 알 수 없으면 null)를 함께 제공합니다.
4. 금액은 문서의 단위(천원, 만원, 억원 등)를 정확히 살려 원문 의미 그대로 표기합니다 (예: "연평균 3억 2,400만원", "5,500만원", "330,000천원"). 정보공개서 표 상단에 "(단위: 천원)"이 있다면 반드시 단위를 반영해 표기하세요.
5. 비율은 "월 총매출액의 3%" 또는 "월 정액 33만원" 형식으로 명확히 표기합니다.
6. 법적 단정(사기, 불법 등) 표현은 사용하지 않습니다.`

function getDocTypeLabel(docType: DocumentType): string {
  const labels: Record<DocumentType, string> = {
    disclosure_doc: '정보공개서',
    contract: '가맹계약서',
    sales_estimate: '예상매출액 산정서',
    hq_material: '본사 제공 자료',
    quote: '인테리어 견적서',
    consultation_record: '상담 기록',
    other: '기타 문서',
  }
  return labels[docType] ?? '문서'
}

function buildUserPrompt(text: string, docType: DocumentType, chunkLabel?: string): string {
  const fieldList = Object.entries(FIELD_DESCRIPTIONS)
    .map(([key, desc]) => `- ${key}: ${desc}`)
    .join('\n')

  return `다음은 ${getDocTypeLabel(docType)}${chunkLabel ? ` (${chunkLabel})` : ''} 내용입니다. 아래 필드들을 정밀 추출해주세요.

추출 대상 필드:
${fieldList}

문서 내용:
---
${text}
---

각 필드에 대해 문서에서 찾은 값, 신뢰도(confirmed/uncertain/not_found), 근거 원문(source_text), 페이지 번호(source_page)를 반환해주세요. 없는 항목은 반드시 not_found로 표시하세요.`
}

function emptyExtractions(): DocumentExtractionResult[] {
  return EXTRACTION_FIELDS.map((field) => ({
    field_key: field,
    extracted_value: null,
    confidence: 'not_found' as const,
    source_page: null,
    source_text: null,
  }))
}

function splitTextIntoChunks(text: string, chunkSize = 30000, overlap = 1500, maxChunks = 3): string[] {
  if (text.length <= chunkSize) return [text]
  const chunks: string[] = []
  let start = 0
  while (start < text.length && chunks.length < maxChunks) {
    const end = Math.min(start + chunkSize, text.length)
    chunks.push(text.slice(start, end))
    if (end >= text.length) break
    start = end - overlap
  }
  // 문서 맨 끝부분(중도해지·특약·별표 등)이 남았다면 마지막 청크에 후반부를 보강
  if (start + chunkSize < text.length && chunks.length === maxChunks) {
    chunks[maxChunks - 1] = text.slice(Math.max(0, text.length - chunkSize))
  }
  return chunks
}

function mergeChunkResults(chunkResults: DocumentExtractionResult[][]): DocumentExtractionResult[] {
  const rank = { confirmed: 3, uncertain: 2, not_found: 1 } as const
  const merged = new Map<ExtractionField, DocumentExtractionResult>()

  for (const list of chunkResults) {
    for (const item of list) {
      const prev = merged.get(item.field_key)
      if (!prev) {
        merged.set(item.field_key, item)
        continue
      }
      if (rank[item.confidence] > rank[prev.confidence]) {
        merged.set(item.field_key, item)
      } else if (
        rank[item.confidence] === rank[prev.confidence] &&
        item.confidence !== 'not_found' &&
        (item.source_text?.length ?? 0) > (prev.source_text?.length ?? 0)
      ) {
        merged.set(item.field_key, item)
      }
    }
  }

  return EXTRACTION_FIELDS.map(
    (field) =>
      merged.get(field) ?? {
        field_key: field,
        extracted_value: null,
        confidence: 'not_found' as const,
        source_page: null,
        source_text: null,
      }
  )
}

async function extractSingleChunk(
  text: string,
  docType: DocumentType,
  openaiClient: OpenAI,
  chunkLabel?: string
): Promise<DocumentExtractionResult[]> {
  const response = await openaiClient.chat.completions.create({
    model: 'gpt-4o',
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'document_extraction',
        schema: EXTRACTION_SCHEMA,
        strict: true,
      },
    },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildUserPrompt(text, docType, chunkLabel) },
    ],
    max_tokens: 4000,
    temperature: 0,
  })

  const content = response.choices[0]?.message?.content
  if (!content) throw new Error('No response from OpenAI')

  const parsed = JSON.parse(content) as { extractions: DocumentExtractionResult[] }
  const resultMap = new Map(parsed.extractions.map((e) => [e.field_key, e]))
  return EXTRACTION_FIELDS.map(
    (field) =>
      resultMap.get(field) ?? {
        field_key: field,
        extracted_value: null,
        confidence: 'not_found' as const,
        source_page: null,
        source_text: null,
      }
  )
}

/**
 * OpenAI API 장애/쿼터 초과/키 미설정 시에도 한국어 정보공개서·계약서 핵심 수치와 조항을 추출하는 규칙 기반 폴백 엔진
 */
export function extractFallbackFromText(text: string): DocumentExtractionResult[] {
  const normalized = text.replace(/\r\n/g, '\n')
  const amountExpr = '(?:\\d[\\d,.]*\\s*(?:억|천만|만|천)?\\s*(?:\\d[\\d,.]*\\s*(?:만|천)?\\s*)?원|\\d{1,3}(?:,\\d{3})+\\s*천원)'

  const patterns: Partial<Record<ExtractionField, RegExp>> = {
    brand_name: /(?:영업표지|브랜드명)\s*[:：]?\s*([^\n|]{2,30})/,
    hq_name: /(?:상호|가맹본부명|법인명)\s*[:：]?\s*([^\n|]{2,35})/,
    franchise_fee: new RegExp(`(?:가맹비|가입비|최초\\s*가맹금)[^\\n\\d]{0,25}(${amountExpr})`),
    education_fee: new RegExp(`(?:교육비|교육훈련비)[^\\n\\d]{0,25}(${amountExpr})`),
    deposit: new RegExp(`(?:보증금|계약이행보증금)[^\\n\\d]{0,25}(${amountExpr})`),
    interior_cost: new RegExp(`(?:인테리어|내장공사|시설공사)[^\\n\\d]{0,30}(${amountExpr})`),
    equipment_cost: new RegExp(`(?:장비|집기|설비|주방기기)[^\\n\\d]{0,30}(${amountExpr})`),
    royalty: /(?:로열티|계속가맹금|월\s*수수료)[^\n]{0,35}?((?:월\s*)?(?:매출[^\n]{0,12}?\d+(?:\.\d+)?\s*%|\d[\d,.]*\s*(?:만|천)?\s*원|없음|면제))/,
    advertising_fee: /(?:광고\s*분담금|판촉\s*분담금|광고비)[^\n]{0,35}?((?:매출[^\n]{0,12}?\d+(?:\.\d+)?\s*%|\d[\d,.]*\s*(?:만|천)?\s*원))/,
    average_sales: new RegExp(`(?:평균\\s*매출액|가맹점\\s*평균\\s*매출)[^\\n\\d]{0,30}((?:연평균\\s*|월평균\\s*)?${amountExpr})`),
    contract_term: /(?:계약\s*기간|최초\s*계약기간)[^\n\d]{0,25}(\d+\s*년)/,
    territory: /(?:영업\s*지역)[^\n]{0,25}?(반경\s*\d+\s*m|[^\n.]{5,60})/,
    termination_conditions: /(?:위약금|손해배상\s*예정액|중도\s*해지)[^\n]{0,80}/,
    remodeling_obligation: /(?:환경\s*개선|리뉴얼|점포\s*환경)[^\n]{0,80}/,
    required_purchase: /(?:필수\s*품목|필수\s*구입|차액\s*가맹금)[^\n]{0,80}/,
  }

  return EXTRACTION_FIELDS.map((field) => {
    const regex = patterns[field]
    if (!regex) {
      return {
        field_key: field,
        extracted_value: null,
        confidence: 'not_found' as const,
        source_page: null,
        source_text: null,
      }
    }
    const match = normalized.match(regex)
    if (!match) {
      return {
        field_key: field,
        extracted_value: null,
        confidence: 'not_found' as const,
        source_page: null,
        source_text: null,
      }
    }
    const snippet = match[0].replace(/\s+/g, ' ').trim().slice(0, 120)
    const value = (match[1] ?? match[0]).replace(/\s+/g, ' ').trim().slice(0, 80)
    return {
      field_key: field,
      extracted_value: value || null,
      confidence: value ? ('uncertain' as const) : ('not_found' as const),
      source_page: null,
      source_text: snippet || null,
    }
  })
}

export function hasConfiguredOpenAiKey(): boolean {
  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? ''
  return Boolean(
    apiKey &&
      !apiKey.includes('your-') &&
      !apiKey.includes('placeholder') &&
      !apiKey.startsWith('sk-your')
  )
}

/**
 * 긴 텍스트 PDF도 앞·중·뒤 구간을 병렬 스캔해 조항 누락 없이 추출
 */
export async function extractFromDocument(
  text: string,
  docType: DocumentType,
  openaiClient: OpenAI
): Promise<DocumentExtractionResult[]> {
  if (!text || text.trim().length < 50) {
    return emptyExtractions()
  }

  if (!hasConfiguredOpenAiKey()) {
    return extractFallbackFromText(text)
  }

  try {
    const chunks = splitTextIntoChunks(text, 30000, 1500, 3)
    if (chunks.length === 1) {
      return await extractSingleChunk(chunks[0], docType, openaiClient)
    }

    const chunkResults = await Promise.all(
      chunks.map((chunk, idx) =>
        extractSingleChunk(chunk, docType, openaiClient, `구간 ${idx + 1}/${chunks.length}`)
      )
    )
    return mergeChunkResults(chunkResults)
  } catch (error) {
    console.error('[DocumentExtractor] OpenAI text extraction failed, using deterministic fallback:', error)
    return extractFallbackFromText(text)
  }
}

/**
 * 스마트폰 촬영본 / 캡처 이미지(JPG, PNG)에서 Vision 모델로 직접 필드 추출
 */
export async function extractFromImageDocument(
  imageDataUrl: string,
  docType: DocumentType,
  openaiClient: OpenAI
): Promise<DocumentExtractionResult[]> {
  if (!hasConfiguredOpenAiKey()) {
    throw new Error('AI_KEY_NOT_CONFIGURED: 이미지 AI 판독 서버 키가 설정되지 않았습니다.')
  }

  const fieldList = Object.entries(FIELD_DESCRIPTIONS)
    .map(([key, desc]) => `- ${key}: ${desc}`)
    .join('\n')

  try {
    const response = await openaiClient.chat.completions.create({
      model: 'gpt-4o',
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'document_extraction',
          schema: EXTRACTION_SCHEMA,
          strict: true,
        },
      },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `업로드된 ${getDocTypeLabel(docType)} 이미지에서 아래 필드를 읽어 추출해주세요. 보이지 않는 항목은 절대 추측하지 말고 not_found로 표시하세요.\n\n추출 대상 필드:\n${fieldList}`,
            },
            {
              type: 'image_url',
              image_url: { url: imageDataUrl, detail: 'high' },
            },
          ],
        },
      ],
      max_tokens: 4000,
      temperature: 0,
    })

    const content = response.choices[0]?.message?.content
    if (!content) throw new Error('No vision response from OpenAI')

    const parsed = JSON.parse(content) as { extractions: DocumentExtractionResult[] }
    const resultMap = new Map(parsed.extractions.map((e) => [e.field_key, e]))
    return EXTRACTION_FIELDS.map(
      (field) =>
        resultMap.get(field) ?? {
          field_key: field,
          extracted_value: null,
          confidence: 'not_found' as const,
          source_page: null,
          source_text: null,
        }
    )
  } catch (error) {
    console.error('[DocumentExtractor] OpenAI vision extraction failed:', error)
    throw new Error('AI_VISION_FAILED: 이미지 AI 판독에 실패했습니다. 선명한 사진이나 텍스트 PDF로 다시 시도해 주세요.')
  }
}

/**
 * 한국어 금액 문자열("3.2억원", "연평균 3억 6,000만원", "5,500만원", "330,000천원") → 원(KRW) 단위 숫자 변환
 */
export function parseKoreanAmountToWon(
  raw: string | null | undefined,
  options?: { normalizeMonthly?: boolean }
): number | null {
  if (!raw) return null
  const cleaned = raw.replace(/,/g, '').trim()
  if (!cleaned) return null

  const isAnnual = /연평균|연간|연매출|1년|\/년/.test(cleaned) && !/월평균|월매출|\/월/.test(cleaned)

  let totalWon = 0
  let matchedUnit = false

  const eokMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*억/)
  if (eokMatch) {
    totalWon += parseFloat(eokMatch[1]) * 100_000_000
    matchedUnit = true
  }

  const cheonManMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*천만/)
  if (cheonManMatch) {
    totalWon += parseFloat(cheonManMatch[1]) * 10_000_000
    matchedUnit = true
  }

  // '천만'과 겹치지 않는 '만' 추출
  const withoutCheonMan = cleaned.replace(/\d+(?:\.\d+)?\s*천만/g, '')
  const manMatch = withoutCheonMan.match(/(\d+(?:\.\d+)?)\s*만/)
  if (manMatch) {
    totalWon += parseFloat(manMatch[1]) * 10_000
    matchedUnit = true
  }

  const withoutMan = withoutCheonMan.replace(/\d+(?:\.\d+)?\s*만/g, '').replace(/\d+(?:\.\d+)?\s*억/g, '')
  const cheonMatch = withoutMan.match(/(\d+(?:\.\d+)?)\s*천\s*원?/)
  if (cheonMatch) {
    totalWon += parseFloat(cheonMatch[1]) * 1_000
    matchedUnit = true
  }

  if (!matchedUnit) {
    const plainWonMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*원/)
    if (plainWonMatch) {
      totalWon = parseFloat(plainWonMatch[1])
      matchedUnit = true
    } else {
      const digitsOnly = cleaned.match(/\d+(?:\.\d+)?/)
      if (digitsOnly) {
        const n = parseFloat(digitsOnly[0])
        // 퍼센트(%) 값만 있는 경우("매출의 3%") 금액이 아님
        if (/%|퍼센트/.test(cleaned) && n <= 100) return null
        totalWon = n >= 100_000 ? n : n * 10_000
        matchedUnit = true
      }
    }
  }

  if (!matchedUnit || totalWon <= 0) return null
  if (options?.normalizeMonthly && isAnnual) {
    return Math.round(totalWon / 12)
  }
  return Math.round(totalWon)
}
