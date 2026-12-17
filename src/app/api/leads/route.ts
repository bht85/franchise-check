import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  getClientIp,
  isValidUuid,
  sanitizeText,
  verifySameOrigin,
} from '@/lib/security'
import type { ConsultationLead, LeadSourceChannel, LeadType, ReportData } from '@/types'

const PRIVATE_LEADS_PATH = '_system/consultation_leads_v1.json'
const CONSENT_VERSION = '2026-12-v2'

const globalForLeads = globalThis as typeof globalThis & {
  __leadsWriteChain?: Promise<void>
}

async function withLeadsWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = globalForLeads.__leadsWriteChain ?? Promise.resolve()
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  globalForLeads.__leadsWriteChain = prev.then(() => gate, () => gate)
  await prev
  try {
    return await fn()
  } finally {
    release()
  }
}
const ALLOWED_LEAD_TYPES = new Set<LeadType>([
  'legal_review',
  'policy_loan',
  'interior_quote',
  'store_setup',
])
const ALLOWED_CHANNELS = new Set<LeadSourceChannel>([
  'landing',
  'brand',
  'compare',
  'area',
  'grants',
  'tools',
  'report',
])

function normalizeKoreanPhone(raw: string): string | null {
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length < 9 || digits.length > 11) return null
  if (!digits.startsWith('0')) return null
  if (digits.startsWith('01') && digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
  }
  if (digits.startsWith('01') && digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  }
  if (digits.startsWith('02') && digits.length === 9) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`
  }
  if (digits.startsWith('02') && digits.length === 10) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, digits.length - 4)}-${digits.slice(-4)}`
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const rlKey = user ? `leads-user:${user.id}` : `leads-ip:${getClientIp(req)}`
  const rl = checkRateLimit(rlKey, user ? 8 : 5, 5 * 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  // 스팸 봇 차단용 허니팟 필드 확인
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 })
  }

  const rawSessionId = body.session_id
  const hasSessionId = typeof rawSessionId === 'string' && rawSessionId.trim().length > 0
  if (hasSessionId && !isValidUuid(rawSessionId)) {
    return NextResponse.json({ error: '유효하지 않은 세션 ID입니다.' }, { status: 400 })
  }
  if (hasSessionId && !user) {
    return NextResponse.json({ error: '로그인 후 리포트 세션에서 신청할 수 있습니다.' }, { status: 401 })
  }

  const leadType = body.lead_type as LeadType
  if (!ALLOWED_LEAD_TYPES.has(leadType)) {
    return NextResponse.json({ error: '올바르지 않은 신청 유형입니다.' }, { status: 400 })
  }

  const rawChannel = String(body.source_channel ?? 'report') as LeadSourceChannel
  const sourceChannel: LeadSourceChannel = ALLOWED_CHANNELS.has(rawChannel)
    ? rawChannel
    : 'report'

  const contactName = sanitizeText(body.contact_name, 40)
  const rawPhone = sanitizeText(body.contact_phone, 25)
  const contactPhone = normalizeKoreanPhone(rawPhone)
  const targetRegion = sanitizeText(body.target_region, 60)
  const openTimeline = sanitizeText(body.open_timeline, 30)
  const contactMethod = sanitizeText(body.contact_method, 30)
  const rawNote = sanitizeText(body.note, 260)
  const note =
    contactMethod && rawNote && !rawNote.startsWith('[')
      ? `[${contactMethod}] ${rawNote}`
      : rawNote || (contactMethod ? `[${contactMethod}]` : '')
  const inputBrandName = sanitizeText(body.brand_name, 80)
  const consentAgreed = body.consent_agreed === true
  const marketingOptIn = body.marketing_opt_in === true

  if (!contactName || !contactPhone) {
    return NextResponse.json({ error: '성함과 정확한 연락처(휴대폰 번호)를 입력해 주세요.' }, { status: 400 })
  }

  if (!targetRegion) {
    return NextResponse.json({ error: '창업 희망 지역을 선택하거나 입력해 주세요.' }, { status: 400 })
  }

  if (!consentAgreed) {
    return NextResponse.json(
      { error: '개인정보 수집 및 제3자 상담 연결 동의가 필요합니다.' },
      { status: 400 }
    )
  }

  const rawCapMan = Number(body.own_capital_man ?? 0)
  let ownCapitalMan =
    Number.isFinite(rawCapMan) && rawCapMan > 0 && rawCapMan <= 500_000
      ? Math.round(rawCapMan)
      : undefined

  let brandName = inputBrandName || '일반 프랜차이즈 창업'
  let readinessScore = 0
  let verifiedReportId: string | null = null
  let verifiedReportData: ReportData | null = null

  // 세션 기반(리포트 페이지)일 때만 소유권 확인 및 리포트 데이터 연동
  if (hasSessionId && user) {
    const sessionId = String(rawSessionId).trim()
    const [{ data: session }, { data: report }] = await Promise.all([
      supabase
        .from('brand_sessions')
        .select('id, user_id, brand:brands(brand_name)')
        .eq('id', sessionId)
        .eq('user_id', user.id)
        .single(),
      supabase
        .from('reports')
        .select('id, report_data')
        .eq('session_id', sessionId)
        .single(),
    ])

    if (!session || !report) {
      return NextResponse.json({ error: '리포트를 찾을 수 없습니다.' }, { status: 404 })
    }

    verifiedReportId = report.id
    verifiedReportData = report.report_data as ReportData
    const brandObj = Array.isArray(session.brand) ? session.brand[0] : session.brand
    brandName =
      (brandObj as { brand_name?: string } | null)?.brand_name ??
      verifiedReportData.brand?.brand_name ??
      brandName
    readinessScore = verifiedReportData.risk_result?.readiness_score ?? 0
    const ownCapWon = Number(verifiedReportData.user_situation?.own_capital ?? 0)
    if (!ownCapitalMan && ownCapWon > 0) {
      ownCapitalMan = Math.round(ownCapWon / 10000)
    }
  }

  // 비공개 Storage 내 리드 파일 Read-Modify-Write 직렬화 (동시 요청 시 덮어쓰기 경합 차단)
  const admin = createSupabaseAdminClient()
  return withLeadsWriteLock(async () => {
    let existingPrivateLeads: ConsultationLead[] = []
    try {
      const { data: blob } = await admin.storage.from('documents').download(PRIVATE_LEADS_PATH)
      if (blob) {
        const parsed = JSON.parse(await blob.text()) as { leads?: ConsultationLead[] }
        if (Array.isArray(parsed.leads)) existingPrivateLeads = parsed.leads
      }
    } catch {
      // 최초 파일 생성
    }

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const isDuplicateRecent = existingPrivateLeads.some(
      (l) =>
        l.contact_phone === contactPhone &&
        l.lead_type === leadType &&
        new Date(l.created_at).getTime() >= sevenDaysAgo
    )

    if (isDuplicateRecent) {
      return NextResponse.json(
        { error: '이미 동일한 분야로 최근 접수된 내역이 있습니다.' },
        { status: 409 }
      )
    }

    const nowIso = new Date().toISOString()
    const newLead: ConsultationLead = {
      id: nanoid(10),
      lead_type: leadType,
      source_channel: sourceChannel,
      contact_name: contactName,
      contact_phone: contactPhone,
      target_region: targetRegion || undefined,
      open_timeline: openTimeline || undefined,
      own_capital_man: ownCapitalMan,
      note: note || undefined,
      brand_name: brandName,
      readiness_score: readinessScore,
      consent_version: CONSENT_VERSION,
      consent_given_at: nowIso,
      marketing_opt_in: marketingOptIn,
      created_at: nowIso,
    }

    const nextPrivateLeads = [...existingPrivateLeads, newLead]
    const { error: storageErr } = await admin.storage
      .from('documents')
      .upload(
        PRIVATE_LEADS_PATH,
        Buffer.from(JSON.stringify({ leads: nextPrivateLeads }), 'utf-8'),
        { contentType: 'application/json', upsert: true }
      )

    if (storageErr) {
      return NextResponse.json({ error: '신청 저장 중 오류가 발생했습니다.' }, { status: 500 })
    }

    const redactedMarker: ConsultationLead = {
      id: newLead.id,
      lead_type: leadType,
      source_channel: sourceChannel,
      contact_name: '신청완료',
      contact_phone: '',
      brand_name: brandName,
      readiness_score: readinessScore,
      created_at: nowIso,
    }

    if (verifiedReportId && verifiedReportData) {
      const { data: latestReport } = await admin
        .from('reports')
        .select('report_data')
        .eq('id', verifiedReportId)
        .maybeSingle()
      const baseReportData =
        (latestReport?.report_data as ReportData | null) ?? verifiedReportData

      const prevMarkers = (baseReportData.lead_requests ?? []).map((l) => ({
        ...l,
        contact_name: '신청완료',
        contact_phone: '',
        note: undefined,
      }))

      const updatedReportData: ReportData = {
        ...baseReportData,
        lead_requests: [...prevMarkers, redactedMarker],
      }

      const { error: updateErr } = await admin
        .from('reports')
        .update({ report_data: updatedReportData })
        .eq('id', verifiedReportId)

      if (updateErr) {
        return NextResponse.json({ error: '상태 업데이트 중 오류가 발생했습니다.' }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true, lead: redactedMarker }, { status: 201 })
  })
}
