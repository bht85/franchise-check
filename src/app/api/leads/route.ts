import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import type { ConsultationLead, ReportData } from '@/types'

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { session_id, lead_type, contact_name, contact_phone, note } = body as {
    session_id?: string
    lead_type?: 'legal_review' | 'policy_loan'
    contact_name?: string
    contact_phone?: string
    note?: string
  }

  if (!session_id || !lead_type || !contact_name?.trim() || !contact_phone?.trim()) {
    return NextResponse.json({ error: '이름과 연락처를 입력해 주세요.' }, { status: 400 })
  }

  if (lead_type !== 'legal_review' && lead_type !== 'policy_loan') {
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

  const newLead: ConsultationLead = {
    id: nanoid(10),
    lead_type,
    contact_name: contact_name.trim(),
    contact_phone: contact_phone.trim(),
    note: note?.trim() || undefined,
    brand_name: brandName,
    readiness_score: reportData.risk_result?.readiness_score ?? 0,
    created_at: new Date().toISOString(),
  }

  const updatedReportData: ReportData = {
    ...reportData,
    lead_requests: [...(reportData.lead_requests ?? []), newLead],
  }

  const { error: updateErr } = await supabase
    .from('reports')
    .update({ report_data: updatedReportData })
    .eq('id', report.id)

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, lead: newLead }, { status: 201 })
}
