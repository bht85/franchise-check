// ============================================================
// 중소벤처기업부(기업마당) 중소기업·소상공인 지원사업 공고 Open API 연동
// - End Point: https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService
// - 30분 L1 메모리 캐시 + 마감일(KST) D-Day 자동 계산 + 소상공인·창업자 우선 추천
// ============================================================

const BIZINFO_URL = 'https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService'
const CACHE_TTL_MS = 30 * 60 * 1000

export type GrantCategoryFilter = 'founder' | 'finance' | 'startup' | 'management'

export interface BizGrantItem {
  id: string
  title: string
  url: string
  orgName: string
  execOrgName: string
  fieldName: string
  targetName: string
  purposeTag: string
  purposeReason: string
  summaryText: string
  applyPeriod: string
  endMs: number | null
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

function parseDeadline(
  rawPeriod?: string,
  rawTitle?: string
): {
  applyPeriod: string
  endMs: number | null
  dDay: number | null
  isClosed: boolean
  isDeadlineSoon: boolean
  isAlwaysOpen: boolean
} {
  const applyPeriod = (rawPeriod ?? '').trim() || '공고문 확인'
  const lower = applyPeriod.toLowerCase()
  const titleLower = (rawTitle ?? '').toLowerCase()
  const isAlwaysOpen =
    lower.includes('상시') || lower.includes('소진') || lower.includes('수시')

  // 명시적 기간종료/접수마감 표현 차단 ("완료시"/"마감시" 같은 상시 표현은 제외)
  const explicitClosedText =
    /(?:접수\s*마감|신청\s*마감|모집\s*종료|접수\s*종료|사업\s*종료|기한\s*만료|\[마감\]|\(마감\))/.test(
      `${lower} ${titleLower}`
    )
  if (explicitClosedText) {
    return {
      applyPeriod,
      endMs: null,
      dDay: -1,
      isClosed: true,
      isDeadlineSoon: false,
      isAlwaysOpen: false,
    }
  }

  const dateMatches = Array.from(
    applyPeriod.matchAll(/(20\d{2})[-./]?(0[1-9]|1[0-2])[-./]?(0[1-9]|[12]\d|3[01])/g)
  )
  if (dateMatches.length === 0) {
    return {
      applyPeriod,
      endMs: null,
      dDay: null,
      isClosed: false,
      isDeadlineSoon: false,
      isAlwaysOpen,
    }
  }

  const last = dateMatches[dateMatches.length - 1]
  const endRaw = `${last[1]}-${last[2]}-${last[3]}`
  const endMs = new Date(`${endRaw}T00:00:00+09:00`).getTime()
  if (!Number.isFinite(endMs)) {
    return {
      applyPeriod,
      endMs: null,
      dDay: null,
      isClosed: false,
      isDeadlineSoon: false,
      isAlwaysOpen,
    }
  }

  const todayMs = getTodayKstMs()
  const dDay = Math.round((endMs - todayMs) / (24 * 60 * 60 * 1000))
  return {
    applyPeriod,
    endMs,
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

// 일반 오프라인 음식점·카페 창업자가 직접 신청하기 어려운 마켓·온라인몰·상인회·B2B·폐업 공고
const NON_STORE_FOUNDER_EXCLUDE = [
  '골목형상점가',
  '상점가 지정',
  '상인회',
  '전통시장 활성화',
  '제로마켓',
  '플리마켓',
  '프리마켓',
  '야시장',
  '박람회',
  '전시회',
  '면세장',
  '전용판매장',
  '라이브커머스',
  '온라인쇼핑몰',
  '온라인 쇼핑몰',
  '온라인 홍보관',
  '온라인 홍보 지원',
  '홈쇼핑',
  '이커머스',
  'e커머스',
  '디자인개발',
  '시제품',
  '특허',
  '지식재산',
  '중소유통업',
  '물류창고',
  '폐업',
  '재기지원',
  '희망리턴',
  '철거지원',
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
  '식품안심',
  '먹거리',
  '카페',
  '상권',
  '착한가격',
  '간판',
  '임대료',
  '소규모',
  '청년창업',
  '예비창업',
  '생애 첫 창업',
  '생애 최초',
  '창업자금',
  '키오스크',
  '디지털 주문',
  '스마트상점',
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

function isExcludedForFoodFounder(raw: {
  title: string
  targetName: string
  summaryText: string
  hashtags: string[]
}): boolean {
  if (isExcludedNonRetail(raw)) return true
  const hay = `${raw.title} ${raw.targetName} ${raw.summaryText} ${raw.hashtags.join(' ')}`.toLowerCase()
  if (NON_STORE_FOUNDER_EXCLUDE.some((kw) => hay.includes(kw))) return true
  // '중소기업' 대상 자금이면서 본문/제목에 소상공인·자영업·외식·창업 특례 언급이 전혀 없으면 제외
  if (
    raw.targetName.includes('중소기업') &&
    !hay.includes('소상공인') &&
    !hay.includes('자영업') &&
    !hay.includes('음식점') &&
    !hay.includes('외식') &&
    !hay.includes('프랜차이즈') &&
    !hay.includes('청년창업')
  ) {
    return true
  }
  return false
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

function classifyFounderGrant(raw: {
  title: string
  fieldName: string
  targetName: string
  summaryText: string
  hashtags: string[]
}): { score: number; purposeTag: string; purposeReason: string } {
  const text = `${raw.title} ${raw.targetName} ${raw.hashtags.join(' ')} ${raw.summaryText}`.toLowerCase()
  if (isExcludedNonRetail(raw)) {
    return { score: -100, purposeTag: '일반 지원', purposeReason: '소상공인·일반 지원 공고' }
  }

  let score = 0
  const isFoodOrFranchise =
    text.includes('프랜차이즈') ||
    text.includes('가맹') ||
    text.includes('외식') ||
    text.includes('음식점') ||
    text.includes('식품위생') ||
    text.includes('식품안심') ||
    text.includes('먹거리') ||
    text.includes('카페')
  const isFacility =
    text.includes('간판') ||
    text.includes('키오스크') ||
    text.includes('디지털 주문') ||
    text.includes('스마트기기') ||
    text.includes('스마트상점') ||
    text.includes('인테리어') ||
    text.includes('청소비') ||
    text.includes('위생등급')
  const isStartupSeed =
    text.includes('예비창업') ||
    text.includes('초기창업') ||
    text.includes('청년창업') ||
    text.includes('청년가게') ||
    text.includes('생애 첫') ||
    text.includes('생애 최초') ||
    text.includes('창업자금')
  const isFinance =
    text.includes('정책자금') ||
    text.includes('특례보증') ||
    text.includes('융자') ||
    text.includes('이차보전') ||
    text.includes('이자비용') ||
    text.includes('비즈플러스')
  const isFixedCost =
    text.includes('고용보험') ||
    text.includes('산재보험') ||
    text.includes('카드수수료') ||
    text.includes('배달수수료') ||
    text.includes('임대료') ||
    text.includes('법률')

  if (text.includes('프랜차이즈') || text.includes('가맹')) score += 75
  if (
    text.includes('외식') ||
    text.includes('음식점') ||
    text.includes('식품위생') ||
    text.includes('식품안심') ||
    text.includes('먹거리') ||
    text.includes('카페')
  ) {
    score += 70
  }
  if (isFacility) score += 50
  if (isStartupSeed) score += 45
  if (isFinance) score += 35
  if (isFixedCost) score += 34
  if (raw.targetName.includes('소상공인') || text.includes('소상공인')) score += 24
  if (text.includes('자영업') || text.includes('점포')) score += 16
  if (raw.fieldName === '금융' || raw.fieldName === '창업') score += 8
  if (isExcludedForFoodFounder(raw)) score -= 80

  let purposeTag = '소상공인 일반'
  let purposeReason = '자영업·소상공인 운영 및 경영 지원'

  if (text.includes('프랜차이즈') || text.includes('가맹')) {
    purposeTag = '프랜차이즈 · 가맹 특화'
    purposeReason = '가맹점주·프랜차이즈 창업자 대상 직접 지원'
  } else if (
    text.includes('외식') ||
    text.includes('음식점') ||
    text.includes('식품위생') ||
    text.includes('식품안심') ||
    text.includes('먹거리') ||
    text.includes('카페')
  ) {
    purposeTag = isFacility ? '음식점 위생 · 설비' : '음식점 · 카페 맞춤'
    purposeReason = isFacility
      ? '음식점 위생관리·디지털 주문·매장 설비비 절감'
      : '외식업·카페 창업을 준비하는 예비 점주 맞춤 공고'
  } else if (isFacility) {
    purposeTag = '간판 · 키오스크 · 설비'
    purposeReason = '매장 오픈 시 간판·키오스크 등 초기 시설비 절감'
  } else if (isStartupSeed) {
    purposeTag = '초기 · 청년 창업 지원'
    purposeReason = '생애 첫 창업 및 청년 예비 점주 자금·보증 지원'
  } else if (isFinance) {
    purposeTag = '창업자금 · 특례보증'
    purposeReason = '고금리 대출 전 저금리 정책자금·이자보전 활용'
  } else if (isFixedCost) {
    purposeTag = '고정비 · 수수료 절감'
    purposeReason = '고용보험료·카드수수료 등 매월 매장 고정비 부담 완화'
  } else if (isFoodOrFranchise) {
    purposeTag = '외식 · 소상공인 맞춤'
  }

  return { score, purposeTag, purposeReason }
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
      const deadline = parseDeadline(r.reqstBeginEndDe, title)
      // 기간 종료·마감 공고는 캐시 적재 단계에서 즉시 제외 (리소스 절감)
      if (deadline.isClosed) continue

      const meta = {
        title,
        fieldName,
        targetName,
        summaryText,
        hashtags,
      }
      // 음식점·카페·프랜차이즈 창업과 무관한 마켓/온라인몰/상인회/R&D 공고는 보관하지 않고 즉시 제외
      if (!isSmallBizOrFranchiseRelevant(meta) || isExcludedForFoodFounder(meta)) {
        continue
      }

      const {
        score: relevanceScore,
        purposeTag,
        purposeReason,
      } = classifyFounderGrant(meta)
      if (relevanceScore < 42) continue

      parsed.push({
        id,
        title,
        url: String(r.pblancUrl ?? '').trim(),
        orgName: String(r.jrsdInsttNm ?? '').trim(),
        execOrgName: String(r.excInsttNm ?? '').trim(),
        fieldName,
        targetName,
        purposeTag,
        purposeReason,
        summaryText,
        applyPeriod: deadline.applyPeriod,
        endMs: deadline.endMs,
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

  const todayMs = getTodayKstMs()
  const filtered = all.filter((item) => {
    // 자정 경과 등으로 기간이 종료된 공고 실시간 제외
    if (item.isClosed || (item.endMs !== null && item.endMs < todayMs)) return false

    const itemText = `${item.title} ${item.summaryText} ${item.hashtags.join(' ')}`.toLowerCase()

    if (category === 'finance') {
      const fin =
        item.fieldName === '금융' ||
        itemText.includes('자금') ||
        itemText.includes('융자') ||
        itemText.includes('보증') ||
        itemText.includes('이자') ||
        itemText.includes('비즈플러스')
      if (!fin) return false
    } else if (category === 'startup') {
      // 점포 오픈 시 간판·키오스크·위생설비·점포 창업 지원 공고
      const fac =
        item.fieldName === '창업' ||
        itemText.includes('간판') ||
        itemText.includes('키오스크') ||
        itemText.includes('디지털 주문') ||
        itemText.includes('스마트기기') ||
        itemText.includes('스마트상점') ||
        itemText.includes('위생') ||
        itemText.includes('청소비') ||
        itemText.includes('인테리어') ||
        itemText.includes('생애 첫') ||
        itemText.includes('청년창업') ||
        itemText.includes('청년가게') ||
        itemText.includes('점포')
      if (!fac) return false
    } else if (category === 'management') {
      // 고정비(고용·산재보험, 카드·배달수수료, 임대료) 및 가맹 법률·외식 경영 지원
      const fixedOrOps =
        itemText.includes('보험') ||
        itemText.includes('수수료') ||
        itemText.includes('임대료') ||
        itemText.includes('법률') ||
        itemText.includes('프랜차이즈') ||
        itemText.includes('가맹') ||
        itemText.includes('외식') ||
        itemText.includes('음식점') ||
        itemText.includes('착한가격')
      if (!fixedOrOps) return false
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
