import { createSupabaseAdminClient } from '@/lib/supabase/server'
import { STORE_PYEONG_LABELS, STORE_STATUS_LABELS } from '@/lib/user-matching'
import type { ConsultationLead, ReportData } from '@/types'

export interface AdminStatRow {
  label: string
  count: number
  sharePct: number
}

export interface AdminAnonStats {
  totalMembers: number
  totalSessions: number
  optInRatePct: number
  highIntentCount: number
  regionDistribution: AdminStatRow[]
  industryDistribution: AdminStatRow[]
  pyeongDistribution: AdminStatRow[]
  storeStatusDistribution: AdminStatRow[]
  timelineDistribution: AdminStatRow[]
  loanDistribution: AdminStatRow[]
  compareCombinations: AdminStatRow[]
}

export interface AdminMemberRecord {
  userId: string
  email: string
  nickname: string
  avatarUrl: string | null
  provider: 'kakao' | 'email' | 'other'
  createdAt: string
  lastSignInAt: string | null
  sessionCount: number
  brandNames: string[]
  latestScore: number | null
  hasAiScan: boolean
  ownCapitalWon: number
  loanPlan: string
  monthlyLoanWon: number
  targetIndustry: string
  targetRegion: string
  openTimeline: string
  openTimelineRaw: string
  storePyeongBand: string
  storeStatus: string
  storeStatusRaw: string
  marketingOptIn: boolean
  marketingOptInAt: string | null
  leadTypes: string[]
  contactPhone: string | null
}

export interface AdminDashboardSnapshot {
  totalUsers: number
  optInUsersCount: number
  capitalKnownCount: number
  totalSessions: number
  todaySessions: number
  premiumSessions: number
  members: AdminMemberRecord[]
  allLeads: ConsultationLead[]
  topBrands: Array<{ name: string; count: number }>
  capitalBuckets: Array<{ label: string; count: number }>
  anonStats: AdminAnonStats
  funnelStats: {
    available: boolean
    counts: Record<string, number>
    utmSources: Array<{ label: string; count: number }>
  }
  recentSessions: Array<{
    id: string
    created_at: string
    user_id: string
    status: string
    is_premium: boolean
    completion_pct: number
    brandName: string
    score: number | null
  }>
}

type BrandRel =
  | { brand_name?: string; expected_location?: string | null }
  | Array<{ brand_name?: string; expected_location?: string | null }>
  | null
  | undefined

type ReportRel =
  | { report_data?: ReportData; verdict?: string }
  | Array<{ report_data?: ReportData; verdict?: string }>
  | null
  | undefined

function extractBrandName(brand: BrandRel): string {
  if (!brand) return '알 수 없음'
  if (Array.isArray(brand)) return brand[0]?.brand_name || '알 수 없음'
  return brand.brand_name || '알 수 없음'
}

function extractReportData(reports: ReportRel): ReportData | null {
  if (!reports) return null
  const first = Array.isArray(reports) ? reports[0] : reports
  return first?.report_data ?? null
}

const TIMELINE_LABELS: Record<string, string> = {
  within_2m: '1~2개월 내',
  within_6m: '3~6개월 내',
  after_6m: '6개월 이후',
  transfer: '양도양수·전환',
}

const LOAN_LABELS: Record<string, string> = {
  no: '자기자본 100%',
  partial: '일부 대출 (30% 이하)',
  major: '대출 비중 높음 (30%+)',
  true: '대출 예정',
  false: '자기자본 100%',
}

function incrementCount(map: Map<string, number>, key: string) {
  const k = key.trim()
  if (!k) return
  map.set(k, (map.get(k) ?? 0) + 1)
}

function toRankedStats(
  map: Map<string, number>,
  totalBase: number,
  limit = 8
): AdminStatRow[] {
  const denom = Math.max(1, totalBase)
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({
      label,
      count,
      sharePct: Math.round((count / denom) * 100),
    }))
}

/**
 * 관리자 전용 통합 회원·창업조건·리드 데이터 집계 (auth.users + user_profiles + brand_sessions + question_answers + private leads)
 */
export async function loadAdminSnapshot(): Promise<AdminDashboardSnapshot> {
  const adminDb = createSupabaseAdminClient()

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [
    authRes,
    profilesRes,
    sessionsRes,
    keyQuestionsRes,
    totalCountRes,
    todayCountRes,
    premiumCountRes,
  ] = await Promise.all([
    adminDb.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    adminDb.from('user_profiles').select('user_id, preferences').limit(1000),
    adminDb
      .from('brand_sessions')
      .select(
        'id, created_at, user_id, brand_id, status, is_premium, completion_pct, brand:brands(brand_name, expected_location), reports(report_data, verdict)'
      )
      .order('created_at', { ascending: false })
      .limit(1000),
    adminDb
      .from('questions')
      .select('id, question_key')
      .in('question_key', ['own_capital', 'loan_plan', 'monthly_loan_payment']),
    adminDb.from('brand_sessions').select('*', { count: 'exact', head: true }),
    adminDb
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', today.toISOString()),
    adminDb
      .from('brand_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('is_premium', true),
  ])

  const keyQuestionIds = (keyQuestionsRes.data ?? []).map((q) => q.id as string)
  const qIdToKey = new Map<string, string>(
    (keyQuestionsRes.data ?? []).map((q) => [q.id as string, q.question_key as string])
  )

  const answersBySession = new Map<string, Record<string, unknown>>()
  if (keyQuestionIds.length > 0) {
    const { data: capAnswers } = await adminDb
      .from('question_answers')
      .select('session_id, question_id, answer_value')
      .in('question_id', keyQuestionIds)
      .limit(3000)

    for (const row of capAnswers ?? []) {
      const sId = row.session_id as string
      const qKey = qIdToKey.get(row.question_id as string)
      if (!qKey) continue
      const prev = answersBySession.get(sId) ?? {}
      prev[qKey] = row.answer_value
      answersBySession.set(sId, prev)
    }
  }

  // 비공개 Storage 내 리드 파일 조회
  let privateLeads: ConsultationLead[] = []
  try {
    const { data: leadBlob } = await adminDb.storage
      .from('documents')
      .download('_system/consultation_leads_v1.json')
    if (leadBlob) {
      const parsed = JSON.parse(await leadBlob.text()) as { leads?: ConsultationLead[] }
      if (Array.isArray(parsed.leads)) {
        privateLeads = parsed.leads
      }
    }
  } catch {
    // 최초 상태 무시
  }

  const legacyLeads: ConsultationLead[] = (sessionsRes.data ?? [])
    .flatMap((s) => extractReportData(s.reports as ReportRel)?.lead_requests ?? [])
    .filter((l) => Boolean(l.contact_phone))

  const mergedLeadMap = new Map<string, ConsultationLead>()
  for (const l of [...legacyLeads, ...privateLeads]) {
    mergedLeadMap.set(l.id, l)
  }
  const allLeads = Array.from(mergedLeadMap.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
  const leadsById = new Map<string, ConsultationLead>(allLeads.map((l) => [l.id, l]))

  const profileMap = new Map<string, Record<string, unknown>>()
  for (const p of profilesRes.data ?? []) {
    profileMap.set(
      p.user_id as string,
      (p.preferences as Record<string, unknown> | null) ?? {}
    )
  }

  const sessions = sessionsRes.data ?? []
  const sessionsByUser = new Map<string, typeof sessions>()
  const brandCounts: Record<string, { name: string; count: number }> = {}

  for (const s of sessions) {
    const uId = s.user_id as string
    const list = sessionsByUser.get(uId) ?? []
    list.push(s)
    sessionsByUser.set(uId, list)

    if (s.brand_id && s.brand) {
      const bName = extractBrandName(s.brand as BrandRel)
      if (!brandCounts[s.brand_id as string]) {
        brandCounts[s.brand_id as string] = { name: bName, count: 0 }
      }
      brandCounts[s.brand_id as string].count++
    }
  }

  const topBrands = Object.values(brandCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)

  const leadsByBrand = new Map<string, ConsultationLead[]>()
  for (const lead of allLeads) {
    const arr = leadsByBrand.get(lead.brand_name) ?? []
    arr.push(lead)
    leadsByBrand.set(lead.brand_name, arr)
  }

  const authUsers = authRes.data?.users ?? []
  const members: AdminMemberRecord[] = authUsers
    .map((u) => {
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>
      const prefs = profileMap.get(u.id) ?? {}
      const userSessions = sessionsByUser.get(u.id) ?? []

      const brandNames = Array.from(
        new Set(userSessions.map((s) => extractBrandName(s.brand as BrandRel)).filter(Boolean))
      )

      let latestScore: number | null = null
      let fallbackOwnCapital = 0
      let fallbackLoan = ''
      let fallbackMonthlyLoan = 0
      let fallbackLocation = ''
      const userLeadTypes = new Set<string>()
      let userLeadPhone: string | null = null

      for (const s of userSessions) {
        const rd = extractReportData(s.reports as ReportRel)
        if (latestScore === null && typeof rd?.risk_result?.readiness_score === 'number') {
          latestScore = rd.risk_result.readiness_score
        }
        const ans = answersBySession.get(s.id as string)
        if (fallbackOwnCapital <= 0) {
          const cap = Number(rd?.user_situation?.own_capital || ans?.own_capital || 0)
          if (cap > 0) fallbackOwnCapital = cap
        }
        if (!fallbackLoan) {
          const lp = String(rd?.user_situation?.use_loan || ans?.loan_plan || '')
          if (lp) fallbackLoan = lp
        }
        if (fallbackMonthlyLoan <= 0) {
          const ml = Number(
            rd?.user_situation?.monthly_loan_payment || ans?.monthly_loan_payment || 0
          )
          if (ml > 0) fallbackMonthlyLoan = ml
        }
        const brandRow = Array.isArray(s.brand) ? s.brand[0] : s.brand
        if (!fallbackLocation && (brandRow as { expected_location?: string } | null)?.expected_location) {
          fallbackLocation = String((brandRow as { expected_location?: string }).expected_location)
        }
        for (const marker of rd?.lead_requests ?? []) {
          const matchedPrivate = leadsById.get(marker.id)
          if (matchedPrivate) {
            userLeadTypes.add(matchedPrivate.lead_type)
            if (!userLeadPhone && matchedPrivate.contact_phone) {
              userLeadPhone = matchedPrivate.contact_phone
            }
          }
        }
      }

      const ownCapitalWon = Number(prefs.own_capital || 0) || fallbackOwnCapital
      const rawLoan = String(prefs.use_loan ?? fallbackLoan ?? '')
      const loanPlan = LOAN_LABELS[rawLoan] || (rawLoan ? rawLoan : '')
      const monthlyLoanWon = Number(prefs.monthly_loan_payment || 0) || fallbackMonthlyLoan
      const rawTimeline = String(prefs.open_timeline ?? '')
      const openTimeline = TIMELINE_LABELS[rawTimeline] || rawTimeline
      const rawPyeong = String(prefs.store_pyeong_band ?? '')
      const storePyeongBand = STORE_PYEONG_LABELS[rawPyeong] || rawPyeong
      const rawStoreStatus = String(prefs.store_status ?? '')
      const storeStatus = STORE_STATUS_LABELS[rawStoreStatus] || rawStoreStatus

      const providers = u.identities?.map((id) => id.provider) ?? []
      const provider: 'kakao' | 'email' | 'other' =
        providers.includes('kakao') || String(meta.iss ?? '').includes('kakao')
          ? 'kakao'
          : u.email
          ? 'email'
          : 'other'

      const nickname = String(
        meta.name || meta.full_name || meta.user_name || meta.preferred_username || '미등록'
      )

      const marketingOptIn =
        prefs.marketing_opt_in === true || prefs.marketing_opt_in === 'true'

      return {
        userId: u.id,
        email: u.email ?? '',
        nickname,
        avatarUrl: (meta.avatar_url as string | undefined) ?? null,
        provider,
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        sessionCount: userSessions.length,
        brandNames,
        latestScore,
        hasAiScan: userSessions.some((s) => Boolean(s.is_premium)),
        ownCapitalWon,
        loanPlan,
        monthlyLoanWon,
        targetIndustry: String(prefs.target_industry ?? ''),
        targetRegion: String(prefs.target_region ?? fallbackLocation ?? ''),
        openTimeline,
        openTimelineRaw: rawTimeline,
        storePyeongBand,
        storeStatus,
        storeStatusRaw: rawStoreStatus,
        marketingOptIn,
        marketingOptInAt: (prefs.marketing_opt_in_at as string | null) ?? null,
        leadTypes: Array.from(userLeadTypes),
        contactPhone: userLeadPhone,
      }
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  const bucketCounts = {
    under30: 0,
    b30to70: 0,
    b70to150: 0,
    over150: 0,
    unknown: 0,
  }
  for (const m of members) {
    const man = Math.round(m.ownCapitalWon / 10000)
    if (man <= 0) bucketCounts.unknown++
    else if (man < 3000) bucketCounts.under30++
    else if (man < 7000) bucketCounts.b30to70++
    else if (man < 15000) bucketCounts.b70to150++
    else bucketCounts.over150++
  }

  const capitalBuckets = [
    { label: '3,000만원 미만', count: bucketCounts.under30 },
    { label: '3,000만~7,000만원', count: bucketCounts.b30to70 },
    { label: '7,000만~1.5억원', count: bucketCounts.b70to150 },
    { label: '1.5억원 이상', count: bucketCounts.over150 },
    { label: '자본 미입력', count: bucketCounts.unknown },
  ]

  const recentSessions = sessions.slice(0, 10).map((s) => {
    const rd = extractReportData(s.reports as ReportRel)
    return {
      id: s.id as string,
      created_at: s.created_at as string,
      user_id: s.user_id as string,
      status: s.status as string,
      is_premium: Boolean(s.is_premium),
      completion_pct: Number(s.completion_pct ?? 0),
      brandName: extractBrandName(s.brand as BrandRel),
      score:
        typeof rd?.risk_result?.readiness_score === 'number'
          ? rd.risk_result.readiness_score
          : null,
    }
  })

  const regionCounts = new Map<string, number>()
  const industryCounts = new Map<string, number>()
  const pyeongCounts = new Map<string, number>()
  const storeStatusCounts = new Map<string, number>()
  const timelineCounts = new Map<string, number>()
  const loanCounts = new Map<string, number>()
  const comparePairCounts = new Map<string, number>()

  for (const m of members) {
    const prefs = profileMap.get(m.userId) ?? {}
    const regionTokens = Array.isArray(prefs.target_regions)
      ? (prefs.target_regions as unknown[]).map((r) => String(r).trim()).filter(Boolean)
      : m.targetRegion
      ? m.targetRegion.split(',').map((r) => r.trim().split(/\s+/)[0]).filter(Boolean)
      : []
    for (const r of new Set(regionTokens)) incrementCount(regionCounts, r)

    const industryTokens = m.targetIndustry
      ? m.targetIndustry.split(',').map((s) => s.trim()).filter(Boolean)
      : []
    for (const ind of new Set(industryTokens)) incrementCount(industryCounts, ind)

    incrementCount(pyeongCounts, m.storePyeongBand || '미입력')
    incrementCount(storeStatusCounts, m.storeStatus || '미입력')
    incrementCount(timelineCounts, m.openTimeline || '미입력')
    incrementCount(loanCounts, m.loanPlan || '미입력')

    if (m.brandNames.length >= 2) {
      const sorted = [...m.brandNames].sort()
      for (let i = 0; i < sorted.length && i < 4; i++) {
        for (let j = i + 1; j < sorted.length && j < 4; j++) {
          incrementCount(comparePairCounts, `${sorted[i]} vs ${sorted[j]}`)
        }
      }
    }
  }

  const totalMembers = members.length
  const optInUsersCount = members.filter((m) => m.marketingOptIn).length
  const highIntentCount = members.filter(
    (m) => m.storeStatusRaw === 'spot_secured' || m.openTimelineRaw === 'within_2m'
  ).length

  const funnelCounts: Record<string, number> = {}
  const utmMap = new Map<string, number>()
  let funnelAvailable = false
  try {
    const { data: funnelRows, error: funnelErr } = await adminDb
      .from('funnel_events')
      .select('event_name, utm_source')
      .order('created_at', { ascending: false })
      .limit(2000)

    if (!funnelErr && Array.isArray(funnelRows)) {
      funnelAvailable = true
      for (const row of funnelRows) {
        const ev = String(row.event_name ?? '')
        if (ev) funnelCounts[ev] = (funnelCounts[ev] ?? 0) + 1
        const utm = String(row.utm_source ?? '').trim()
        if (utm) utmMap.set(utm, (utmMap.get(utm) ?? 0) + 1)
      }
    }
  } catch {
    funnelAvailable = false
  }
  const utmSources = Array.from(utmMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, count]) => ({ label, count }))

  const anonStats: AdminAnonStats = {
    totalMembers,
    totalSessions: totalCountRes.count ?? sessions.length,
    optInRatePct: totalMembers > 0 ? Math.round((optInUsersCount / totalMembers) * 100) : 0,
    highIntentCount,
    regionDistribution: toRankedStats(regionCounts, totalMembers, 8),
    industryDistribution: toRankedStats(industryCounts, totalMembers, 6),
    pyeongDistribution: toRankedStats(pyeongCounts, totalMembers, 5),
    storeStatusDistribution: toRankedStats(storeStatusCounts, totalMembers, 5),
    timelineDistribution: toRankedStats(timelineCounts, totalMembers, 5),
    loanDistribution: toRankedStats(loanCounts, totalMembers, 4),
    compareCombinations: toRankedStats(comparePairCounts, Math.max(1, members.filter((m) => m.brandNames.length >= 2).length), 8),
  }

  return {
    totalUsers: totalMembers,
    optInUsersCount,
    capitalKnownCount: members.filter((m) => m.ownCapitalWon > 0 || Boolean(m.targetRegion)).length,
    totalSessions: totalCountRes.count ?? sessions.length,
    todaySessions: todayCountRes.count ?? 0,
    premiumSessions: premiumCountRes.count ?? 0,
    members,
    allLeads,
    topBrands,
    capitalBuckets,
    anonStats,
    funnelStats: {
      available: funnelAvailable,
      counts: funnelCounts,
      utmSources,
    },
    recentSessions,
  }
}
