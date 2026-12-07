import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { checkRateLimit, isAdminUser } from '@/lib/security'
import { loadAdminSnapshot } from '@/lib/admin-data'

export const dynamic = 'force-dynamic'

/**
 * Excel CSV 수식 인젝션(=, +, -, @, 탭, 개행) 및 RFC 4180 따옴표 이스케이프
 */
function csvCell(raw: string | number | boolean | null | undefined): string {
  const str = String(raw ?? '')
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return `"${neutralized.replace(/"/g, '""')}"`
}

function toCsvLines(rows: Array<Array<string | number | boolean | null | undefined>>): string {
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
}

export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isAdminUser(user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const rl = checkRateLimit(`admin-export:${user.id}`, 10, 60_000)
  if (!rl.allowed) {
    return NextResponse.json({ error: '요청이 너무 많습니다.' }, { status: 429 })
  }

  const exportType = req.nextUrl.searchParams.get('type') ?? 'members_all'
  const snapshot = await loadAdminSnapshot()
  const dateStamp = new Date().toISOString().slice(0, 10)

  let csv = ''
  let filename = `fc-check-${exportType}-${dateStamp}.csv`

  if (exportType === 'leads') {
    filename = `fc-check-leads-${dateStamp}.csv`
    const header = [
      '신청유형',
      '브랜드명',
      '준비도점수',
      '성함',
      '연락처',
      '희망지역',
      '오픈시기',
      '보유자본(만원)',
      '메모',
      '개인정보동의일시',
      '신청일시',
    ]
    const body = snapshot.allLeads.map((l) => [
      l.lead_type === 'legal_review'
        ? '가맹거래사 검토'
        : l.lead_type === 'interior_quote'
        ? '인테리어 비교견적'
        : '정책자금 진단',
      l.brand_name,
      l.readiness_score,
      l.contact_name,
      l.contact_phone,
      l.target_region ?? '',
      l.open_timeline ?? '',
      l.own_capital_man ?? '',
      l.note ?? '',
      l.consent_given_at ?? '',
      l.created_at,
    ])
    csv = toCsvLines([header, ...body])
  } else {
    const isOptInOnly = exportType === 'members_optin'
    filename = isOptInOnly
      ? `fc-check-optin-members-${dateStamp}.csv`
      : `fc-check-all-members-${dateStamp}.csv`
    const targetMembers = isOptInOnly
      ? snapshot.members.filter((m) => m.marketingOptIn)
      : snapshot.members

    const header = [
      '이메일',
      '닉네임',
      '가입경로',
      '혜택수신동의',
      '동의일시',
      '검토브랜드목록',
      '검증건수',
      '최신준비도점수',
      '보유자기자본(만원)',
      '대출계획',
      '관심업종',
      '창업희망지역',
      '오픈시기',
      '상담연락처',
      '가입일시',
      '최근접속일시',
    ]
    const body = targetMembers.map((m) => [
      m.email,
      m.nickname,
      m.provider,
      m.marketingOptIn ? 'Y' : 'N',
      m.marketingOptInAt ?? '',
      m.brandNames.join(' / '),
      m.sessionCount,
      m.latestScore ?? '',
      m.ownCapitalWon > 0 ? Math.round(m.ownCapitalWon / 10000) : '',
      m.loanPlan,
      m.targetIndustry,
      m.targetRegion,
      m.openTimeline,
      m.contactPhone ?? '',
      m.createdAt,
      m.lastSignInAt ?? '',
    ])
    csv = toCsvLines([header, ...body])
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store, private',
    },
  })
}
