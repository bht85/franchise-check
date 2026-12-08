// ============================================================
// 중소벤처기업부(기업마당) 중소기업·소상공인 지원사업 공고 Open API 연동
// - End Point: https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService
// - 30분 L1 메모리 캐시 + 마감일(KST) D-Day 자동 계산 + 소상공인·창업자 우선 추천
// ============================================================

const BIZINFO_URL = 'https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService'
const CACHE_TTL_MS = 30 * 60 * 1000

export type GrantCategoryFilter = 'founder' | 'finance' | 'startup' | 'management' | 'all'

export interface BizGrantItem {
  id: string
  title: string
  url: string
  orgName: string
  execOrgName: string
  fieldName: string
  targetName: string
  summaryText: string
  applyPeriod: string
  dDay: number | null
  isClosed: boolean
  isDeadlineSoon: boolean
  isAlwaysOpen: boolean
  hashtags: string[]
  contact: string
  applyMethod: string
  createdAt: string
  relevanceScore: number
}

interface RawBizinfoItem {
  pblancId?: string
  pblancNm?: string
  pblancUrl?: string
  jrsdInsttNm?: string
  excInsttNm?: string
  bsnsSumryCn?: string
  pldirSportRealmLclasCodeNm?: string
  creatPnttm?: string
  reqstBeginEndDe?: string
  trgetNm?: string
  hashtags?: string
  reqstMthPapersCn?: string
  refrncNm?: string
}

const REGION_KEYWORDS: Record<string, string[]> = {
  서울: ['서울'],
  경기: ['경기'],
  인천: ['인천'],
  부산: ['부산'],
  대구: ['대구'],
  대전: ['대전'],
  광주: ['광주'],
  울산: ['울산'],
  세종: ['세종'],
  강원: ['강원'],
  충북: ['충북', '충청북'],
  충남: ['충남', '충청남'],
  전북: ['전북', '전북특별', '전라북'],
  전남: ['전남', '전라남'],
  경북: ['경북', '경상북'],
  경남: ['경남', '경상남'],
  제주: ['제주'],
}

const globalForBizinfo = globalThis as typeof globalThis & {
  __bizinfoCache?: { items: BizGrantItem[]; fetchedAt: number; expiresAt: number }
  __bizinfoInFlight?: Promise<BizGrantItem[]>
}

function getEncodedKey(): string | null {
  const raw = process.env.DATA_GO_KR_API_KEY?.trim()
  if (!raw) return null
  return raw.includes('%') ? raw : encodeURIComponent(raw)
}

function stripHtmlAndClean(raw?: string): string {
  if (!raw) return ''
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[☞●■◆▶▷※]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function getTodayKstMs(): number {
  const kstStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })
  return new Date(`${kstStr}T00:00:00+09:00`).getTime()
}

function parseDeadline(rawPeriod?: string): {
  applyPeriod: string
  dDay: number | null
  isClosed: boolean
  isDeadlineSoon: boolean
  isAlwaysOpen: boolean
} {
  const applyPeriod = (rawPeriod ?? '').trim() || '공고문 확인'
  const lower = applyPeriod.toLowerCase()
  const isAlwaysOpen =
    lower.includes('상시') || lower.includes('소진') || lower.includes('수시')

  const dates = applyPeriod.match(/\d{4}[-.]\d{2}[-.]\d{2}/g)
  if (!dates || dates.length === 0) {
    return {
      applyPeriod,
      dDay: null,
      isClosed: false,
      isDeadlineSoon: false,
      isAlwaysOpen,
    }
  }

  const endRaw = dates[dates.length - 1].replace(/\./g, '-')
  const endMs = new Date(`${endRaw}T00:00:00+09:00`).getTime()
  if (!Number.isFinite(endMs)) {
    return { applyPeriod, dDay: null, isClosed: false, isDeadlineSoon: false, isAlwaysOpen }
  }

  const todayMs = getTodayKstMs()
  const dDay = Math.round((endMs - todayMs) / (24 * 60 * 60 * 1000))
  return {
    applyPeriod,
    dDay,
    isClosed: dDay < 0,
    isDeadlineSoon: dDay >= 0 && dDay <= 7,
    isAlwaysOpen,
  }
}

const EXCLUDE_PATTERNS = [
  '어촌정착',
  '귀어',
  '귀농',
  '농업',
  '농림',
  '어업',
  '임업',
  '수산',
  '축산',
  '양식',
  '해상풍력',
  '무탄소',
  '태양광',
  '산업재해예방',
  '스마트공장',
  '소공인',
  '제조업',
  '공장',
  'r&d',
  '기술개발',
  '딥테크',
  '바이오',
  '반도체',
  '이차전지',
  '우주',
  '항공',
  '문화산업',
  '웹툰',
  '게임',
  '음반',
  '출판',
  '수출바우처',
  '해외진출',
  '무역',
  '방위산업',
  '조달',
]

const SMALL_BIZ_POSITIVE = [
  '소상공인',
  '자영업',
  '프랜차이즈',
  '가맹',
  '점포',
  '외식',
  '음식점',
  '식품위생',
  '식품진흥',
  '카페',
  '상권',
  '골목',
  '착한가격',
  '간판',
  '임대료',
  '소규모',
  '청년창업',
  '예비창업',
  '생애 첫 창업',
  '생애 최초',
  '창업자금',
]

const SPECIFIC_REGION_NAMES = Object.keys(REGION_KEYWORDS)

function isExcludedNonRetail(raw: {
  title: string
  targetName: string
  summaryText: string
  hashtags: string[]
}): boolean {
  const hay = `${raw.title} ${raw.targetName} ${raw.summaryText} ${raw.hashtags.join(' ')}`.toLowerCase()
  return EXCLUDE_PATTERNS.some((kw) => hay.includes(kw))
}

function isSmallBizOrFranchiseRelevant(raw: {
  title: string
  fieldName: string
  targetName: string
  summaryText: string
  hashtags: string[]
}): boolean {
  if (isExcludedNonRetail(raw)) return false
  if (raw.targetName.includes('소상공인')) return true
  const hay = `${raw.title} ${raw.targetName} ${raw.summaryText} ${raw.hashtags.join(' ')}`.toLowerCase()
  return SMALL_BIZ_POSITIVE.some((kw) => hay.includes(kw))
}

function computeFounderRelevance(raw: {
  title: string
  fieldName: string
  targetName: string
  summaryText: string
  hashtags: string[]
}): number {
  const text = `${raw.title} ${raw.targetName} ${raw.hashtags.join(' ')} ${raw.summaryText}`.toLowerCase()
  if (isExcludedNonRetail(raw)) return -100

  let score = 0
  if (text.includes('프랜차이즈') || text.includes('가맹')) score += 60
  if (raw.targetName.includes('소상공인') || text.includes('소상공인')) score += 40
  if (text.includes('자영업') || text.includes('외식') || text.includes('음식점') || text.includes('식품진흥')) score += 28
  if (text.includes('예비창업') || text.includes('초기창업') || text.includes('청년창업') || text.includes('생애 첫')) score += 24
  if (text.includes('정책자금') || text.includes('특례보증') || text.includes('융자') || text.includes('이차보전')) score += 20
  if (text.includes('점포') || text.includes('임대료') || text.includes('간판') || text.includes('인테리어') || text.includes('키오스크')) score += 20
  if (raw.fieldName === '금융' || raw.fieldName === '창업') score += 10
  if (raw.fieldName === '경영' || raw.fieldName === '내수') score += 6
  // 폐업·재기 지원은 예비·초기 창업자 기본 추천에서 후순위 배치
  if (text.includes('폐업') || text.includes('재기지원')) score -= 35
  return score
}

async function fetchBizinfoPage(pageNo: number, numOfRows: number, key: string): Promise<{
  totalCount: number
  items: RawBizinfoItem[]
}> {
  const url = `${BIZINFO_URL}?serviceKey=${key}&pageNo=${pageNo}&numOfRows=${numOfRows}&dataType=json`
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Bizinfo HTTP ${res.status}`)
  const json = (await res.json()) as {
    response?: {
      header?: { resultCode?: string }
      body?: {
        totalCount?: number
        items?: { item?: RawBizinfoItem[] | RawBizinfoItem }
      }
    }
  }
  if (json.response?.header?.resultCode !== '00') {
    throw new Error(`Bizinfo code ${json.response?.header?.resultCode ?? 'unknown'}`)
  }
  const body = json.response.body
  const rawItem = body?.items?.item
  const items = Array.isArray(rawItem) ? rawItem : rawItem ? [rawItem] : []
  return {
    totalCount: Number(body?.totalCount ?? items.length),
    items,
  }
}

async function loadAllBizinfoGrants(): Promise<BizGrantItem[]> {
  const now = Date.now()
  if (globalForBizinfo.__bizinfoCache && globalForBizinfo.__bizinfoCache.expiresAt > now) {
    return globalForBizinfo.__bizinfoCache.items
  }
  if (globalForBizinfo.__bizinfoInFlight) {
    return globalForBizinfo.__bizinfoInFlight
  }

  globalForBizinfo.__bizinfoInFlight = (async () => {
    const key = getEncodedKey()
    if (!key) return []

    const pageSize = 500
    const first = await fetchBizinfoPage(1, pageSize, key)
    const totalPages = Math.min(Math.ceil(first.totalCount / pageSize), 4)
    const restPages =
      totalPages > 1
        ? await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, i) =>
              fetchBizinfoPage(i + 2, pageSize, key)
                .then((r) => r.items)
                .catch(() => [] as RawBizinfoItem[])
            )
          )
        : []

    const allRaw = [...first.items, ...restPages.flat()]
    const seenIds = new Set<string>()
    const parsed: BizGrantItem[] = []

    for (const r of allRaw) {
      const id = String(r.pblancId ?? '').trim()
      const title = stripHtmlAndClean(r.pblancNm)
      if (!id || !title || seenIds.has(id)) continue
      seenIds.add(id)

      const fieldName = String(r.pldirSportRealmLclasCodeNm ?? '').trim()
      const targetName = String(r.trgetNm ?? '').trim()
      const summaryText = stripHtmlAndClean(r.bsnsSumryCn).slice(0, 260)
      const hashtags = String(r.hashtags ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      const deadline = parseDeadline(r.reqstBeginEndDe)
      const relevanceScore = computeFounderRelevance({
        title,
        fieldName,
        targetName,
        summaryText,
        hashtags,
      })

      parsed.push({
        id,
        title,
        url: String(r.pblancUrl ?? '').trim(),
        orgName: String(r.jrsdInsttNm ?? '').trim(),
        execOrgName: String(r.excInsttNm ?? '').trim(),
        fieldName,
        targetName,
        summaryText,
        applyPeriod: deadline.applyPeriod,
        dDay: deadline.dDay,
        isClosed: deadline.isClosed,
        isDeadlineSoon: deadline.isDeadlineSoon,
        isAlwaysOpen: deadline.isAlwaysOpen,
        hashtags,
        contact: stripHtmlAndClean(r.refrncNm).slice(0, 120),
        applyMethod: stripHtmlAndClean(r.reqstMthPapersCn).slice(0, 140),
        createdAt: String(r.creatPnttm ?? '').trim(),
        relevanceScore,
      })
    }

    globalForBizinfo.__bizinfoCache = {
      items: parsed,
      fetchedAt: now,
      expiresAt: now + CACHE_TTL_MS,
    }
    return parsed
  })().finally(() => {
    globalForBizinfo.__bizinfoInFlight = undefined
  })

  return globalForBizinfo.__bizinfoInFlight
}

export async function searchBizinfoGrants(params: {
  region?: string
  category?: GrantCategoryFilter
  query?: string
  sigunguHint?: string
  industryKeywords?: string[]
  page?: number
  limit?: number
}): Promise<{ totalMatched: number; page: number; totalPages: number; items: BizGrantItem[] }> {
  const {
    region = '전체',
    category = 'founder',
    query = '',
    sigunguHint = '',
    industryKeywords = [],
    page = 1,
    limit = 10,
  } = params
  const all = await loadAllBizinfoGrants()

  const normQuery = query.trim().toLowerCase()
  const normSigungu = sigunguHint.replace(/(시|군|구)$/, '').trim()
  const normIndustry = industryKeywords.map((k) => k.trim()).filter(Boolean)
  const regionList =
    region && region !== '전체'
      ? region
          .split(',')
          .map((r) => r.trim())
          .filter((r) => r && r !== '전체')
      : []

  const filtered = all.filter((item) => {
    // 이미 마감된 공고 제외
    if (item.isClosed) return false

    const smallBizFit = isSmallBizOrFranchiseRelevant(item)

    if (category === 'founder') {
      if (!smallBizFit || item.relevanceScore < 25) return false
    } else if (category === 'finance') {
      const fin =
        item.fieldName === '금융' ||
        item.title.includes('자금') ||
        item.title.includes('융자') ||
        item.title.includes('보증')
      if (!fin || !smallBizFit) return false
    } else if (category === 'startup') {
      const st = item.fieldName === '창업' || item.title.includes('창업')
      if (!st || !smallBizFit) return false
    } else if (category === 'management') {
      const mgmt = item.fieldName === '경영' || item.fieldName === '내수'
      if (!mgmt || !smallBizFit) return false
    }

    if (regionList.length > 0) {
      const orgAndTitle = `${item.orgName} ${item.title}`
      const isNationwide =
        item.orgName.includes('중소벤처기업부') ||
        item.orgName.includes('기획재정부') ||
        item.orgName.includes('소상공인시장진흥공단') ||
        item.orgName.includes('신용보증') ||
        item.orgName.includes('고용노동부')
      const matchesAnyTarget = regionList.some((reg) =>
        (REGION_KEYWORDS[reg] ?? [reg]).some((t) => orgAndTitle.includes(t))
      )
      const belongsToOtherRegion = SPECIFIC_REGION_NAMES.some(
        (r) =>
          !regionList.includes(r) &&
          (REGION_KEYWORDS[r] ?? [r]).some((kw) => orgAndTitle.includes(kw))
      )
      if (!matchesAnyTarget && (!isNationwide || belongsToOtherRegion)) {
        return false
      }
    }

    if (normQuery) {
      const hay = `${item.title} ${item.orgName} ${item.summaryText} ${item.hashtags.join(' ')}`.toLowerCase()
      if (!hay.includes(normQuery)) return false
    }

    return true
  })

  // 마감 임박 / 시·군·구 & 업종 맞춤도 / 소상공인 관련도 / 최신 등록순 정렬
  const getPersonalBoost = (item: BizGrantItem): number => {
    let boost = 0
    const text = `${item.orgName} ${item.title} ${item.summaryText} ${item.hashtags.join(' ')}`
    if (normSigungu && normSigungu.length >= 2 && text.includes(normSigungu)) {
      boost += 40
    }
    if (normIndustry.length > 0 && normIndustry.some((kw) => text.includes(kw))) {
      boost += 12
    }
    return boost
  }

  filtered.sort((a, b) => {
    const scoreA = a.relevanceScore + getPersonalBoost(a)
    const scoreB = b.relevanceScore + getPersonalBoost(b)
    if (scoreA !== scoreB) return scoreB - scoreA
    if (a.isDeadlineSoon !== b.isDeadlineSoon) return a.isDeadlineSoon ? -1 : 1
    return b.createdAt.localeCompare(a.createdAt)
  })

  const safeLimit = Math.min(Math.max(limit, 1), 30)
  const totalMatched = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalMatched / safeLimit))
  const safePage = Math.min(Math.max(Math.floor(page), 1), totalPages)
  const offset = (safePage - 1) * safeLimit

  return {
    totalMatched,
    page: safePage,
    totalPages,
    items: filtered.slice(offset, offset + safeLimit),
  }
}
