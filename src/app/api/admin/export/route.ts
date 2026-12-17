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

const LEAD_TYPE_LABEL: Record<string, string> = {
  legal_review: '가맹거래사 검토',
  policy_loan: '정책자금 진단',
  interior_quote: '인테리어 비교견적',
  store_setup: '오픈패키지(POS·세무)',
}

const CHANNEL_LABEL: Record<string, string> = {
  landing: '메인 조회',
  brand: '브랜드 상세',
  compare: '비교표',
  area: '상권 밀집도',
  grants: '지원금 공고',
  tools: '무료 계산기',
  report: '검증 리포트',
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

  if (exportType === 'anon_stats') {
    filename = `fc-check-anon-stats-${dateStamp}.csv`
    const header = ['구분', '항목', '건수', '비중(%)']
    const totalM = Math.max(1, snapshot.anonStats.totalMembers)
    const rows: Array<Array<string | number>> = [
      ['전체요약', '누적 가입 회원(익명 집계)', snapshot.anonStats.totalMembers, 100],
      ['전체요약', '누적 브랜드 검증 세션', snapshot.anonStats.totalSessions, 100],
      ['전체요약', '고의도(점포확보·2개월내)', snapshot.anonStats.highIntentCount, Math.round((snapshot.anonStats.highIntentCount / totalM) * 100)],
      ['전체요약', '혜택 수신 동의 비율', snapshot.optInUsersCount, snapshot.anonStats.optInRatePct],
      ...snapshot.capitalBuckets.map((b) => [
        '자기자본구간',
        b.label,
        b.count,
        Math.round((b.count / totalM) * 100),
      ]),
      ...snapshot.anonStats.regionDistribution.map((r) => ['희망지역', r.label, r.count, r.sharePct]),
      ...snapshot.anonStats.industryDistribution.map((r) => ['관심업종', r.label, r.count, r.sharePct]),
      ...snapshot.anonStats.pyeongDistribution.map((r) => ['예상매장평수', r.label, r.count, r.sharePct]),
      ...snapshot.anonStats.storeStatusDistribution.map((r) => ['점포준비상태', r.label, r.count, r.sharePct]),
      ...snapshot.anonStats.timelineDistribution.map((r) => ['예상오픈시기', r.label, r.count, r.sharePct]),
      ...snapshot.anonStats.loanDistribution.map((r) => ['자금대출계획', r.label, r.count, r.sharePct]),
      ...snapshot.topBrands.map((b) => [
        '관심브랜드TOP',
        b.name,
        b.count,
        Math.round((b.count / Math.max(1, snapshot.totalSessions)) * 100),
      ]),
      ...snapshot.anonStats.compareCombinations.map((c) => ['다중비교조합', c.label, c.count, c.sharePct]),
    ]
    csv = toCsvLines([header, ...rows])
  } else if (exportType === 'leads') {
    filename = `fc-check-leads-${dateStamp}.csv`
    const header = [
      '신청유형',
      '유입경로',
      '브랜드명',
      '준비도점수',
      '성함',
      '연락처',
      '희망지역',
      '오픈시기',
      '가용예산(만원)',
      '유효DB검증',
      '동의버전',
      '개인정보동의일시',
      '메모',
      '신청일시',
    ]
    const body = snapshot.allLeads.map((l) => {
      const isCompleteLead = Boolean(
        l.contact_name && l.contact_phone && l.target_region && l.consent_given_at
      )
      return [
        LEAD_TYPE_LABEL[l.lead_type] ?? l.lead_type,
        CHANNEL_LABEL[l.source_channel ?? 'report'] ?? '검증 리포트',
        l.brand_name,
        l.readiness_score,
        l.contact_name,
        l.contact_phone,
        l.target_region ?? '',
        l.open_timeline ?? '',
        l.own_capital_man ?? '',
        isCompleteLead ? '유효(지역·동의완료)' : '보완필요',
        l.consent_version ?? '2026-12-v1',
        l.consent_given_at ?? '',
        l.note ?? '',
        l.created_at,
      ]
    })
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
      '예상매장평수',
      '점포준비상태',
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
      m.storePyeongBand,
      m.storeStatus,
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
