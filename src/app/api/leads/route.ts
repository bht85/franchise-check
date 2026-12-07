import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import {
  checkRateLimit,
  isValidUuid,
  sanitizeText,
  verifySameOrigin,
} from '@/lib/security'
import type { ConsultationLead, ReportData } from '@/types'

const PRIVATE_LEADS_PATH = '_system/consultation_leads_v1.json'

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 })
  }

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rl = checkRateLimit(`leads:${user.id}`, 5, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '신청 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  const session_id = body.session_id
  const lead_type = body.lead_type
  const contact_name = sanitizeText(body.contact_name, 40)
  const contact_phone = sanitizeText(body.contact_phone, 25)
  const target_region = sanitizeText(body.target_region, 60)
  const open_timeline = sanitizeText(body.open_timeline, 30)
  const note = sanitizeText(body.note, 300)
  const consent_agreed = body.consent_agreed === true

  if (!isValidUuid(session_id) || !contact_name || !contact_phone) {
    return NextResponse.json({ error: '이름과 연락처를 정확히 입력해 주세요.' }, { status: 400 })
  }

  if (!consent_agreed) {
    return NextResponse.json(
      { error: '개인정보 수집 및 상담 연결 동의가 필요합니다.' },
      { status: 400 }
    )
  }

  if (!/^[0-9+\-\s()]{8,20}$/.test(contact_phone)) {
    return NextResponse.json({ error: '유효한 연락처 형식을 입력해 주세요.' }, { status: 400 })
  }

  if (
    lead_type !== 'legal_review' &&
    lead_type !== 'policy_loan' &&
    lead_type !== 'interior_quote'
  ) {
    return NextResponse.json({ error: '올바르지 않은 신청 유형입니다.' }, { status: 400 })
  }

  // 본인 세션 및 리포트 확인
  const [{ data: session }, { data: report }] = await Promise.all([
    supabase
      .from('brand_sessions')
      .select('id, user_id, brand:brands(brand_name)')
      .eq('id', session_id)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('reports')
      .select('id, report_data')
      .eq('session_id', session_id)
      .single(),
  ])

  if (!session || !report) {
    return NextResponse.json({ error: '리포트를 찾을 수 없습니다.' }, { status: 404 })
  }

  const reportData = report.report_data as ReportData
  const brandObj = Array.isArray(session.brand) ? session.brand[0] : session.brand
  const brandName =
    (brandObj as { brand_name?: string } | null)?.brand_name ??
    reportData.brand?.brand_name ??
    '미지정 브랜드'

  const nowIso = new Date().toISOString()
  const ownCapWon = Number(reportData.user_situation?.own_capital ?? 0)
  const newLead: ConsultationLead = {
    id: nanoid(10),
    lead_type,
    contact_name,
    contact_phone,
    target_region: target_region || undefined,
    open_timeline: open_timeline || undefined,
    own_capital_man: ownCapWon > 0 ? Math.round(ownCapWon / 10000) : undefined,
    note: note || undefined,
    brand_name: brandName,
    readiness_score: reportData.risk_result?.readiness_score ?? 0,
    consent_given_at: nowIso,
    created_at: nowIso,
  }

  // 1) 연락처·실명 PII는 관리자 전용 비공개 Storage(_system/consultation_leads_v1.json)에 격리 저장
  const admin = createSupabaseAdminClient()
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

  // 2) reports.report_data에는 연락처·성함 PII를 비운 신청 완료 마커만 기록 (공유 링크 노출 완전 차단)
  const redactedMarker: ConsultationLead = {
    id: newLead.id,
    lead_type,
    contact_name: '신청완료',
    contact_phone: '',
    brand_name: brandName,
    readiness_score: newLead.readiness_score,
    created_at: newLead.created_at,
  }

  const prevMarkers = (reportData.lead_requests ?? []).map((l) => ({
    ...l,
    contact_name: '신청완료',
    contact_phone: '',
    note: undefined,
  }))

  const updatedReportData: ReportData = {
    ...reportData,
    lead_requests: [...prevMarkers, redactedMarker],
  }

  const { error: updateErr } = await admin
    .from('reports')
    .update({ report_data: updatedReportData })
    .eq('id', report.id)

  if (updateErr) {
    return NextResponse.json({ error: '상태 업데이트 중 오류가 발생했습니다.' }, { status: 500 })
  }

  return NextResponse.json({ success: true, lead: redactedMarker }, { status: 201 })
}
