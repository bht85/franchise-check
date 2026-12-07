// ============================================================
// 공정거래위원회 가맹사업 정보공개서 Open API 연동 + 24시간 캐시 어댑터
// - FftcBrandFrcsStatsService/getBrandFrcsStats (가맹점 수·변동·평균매출)
// - FftcBrandFntnStatsService/getBrandFntnStats (가맹비·교육비·보증금·기타·합계)
// - 주의: 모든 금액 단위 = 천원 (x 1,000 = 원)
// ============================================================

export interface FtcBrandSummary {
  year: string
  brandName: string
  hqName: string
  categoryLarge: string
  categoryMedium: string
  storeCount: number
  newCount: number
  endCount: number
  cancelCount: number
  transferCount: number
  closureCount: number
  closureRatePct: number
  annualAvgSalesWon: number
  monthlyAvgSalesWon: number
  areaAvgSalesWon: number
  franchiseFeeWon: number
  educationFeeWon: number
  depositWon: number
  otherStartupFeeWon: number
  totalStartupCostWon: number
}

interface RawFrcsItem {
  yr?: string
  indutyLclasNm?: string
  indutyMlsfcNm?: string
  corpNm?: string
  brandNm?: string
  frcsCnt?: number
  newFrcsRgsCnt?: number
  ctrtEndCnt?: number
  ctrtCncltnCnt?: number
  nmChgCnt?: number
  avrgSlsAmt?: number
  arUnitAvrgSlsAmt?: number
}

interface RawFntnItem {
  yr?: string
  indutyLclasNm?: string
  indutyMlsfcNm?: string
  corpNm?: string
  brandNm?: string
  jngBzmnJngAmt?: number
  jngBzmnEduAmt?: number
  jngBzmnAssrncAmt?: number
  jngBzmnEtcAmt?: number
  smtnAmt?: number
}

interface FtcCacheStore {
  data: FtcBrandSummary[]
  expiresAt: number
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const FTC_TARGET_YEAR = '2025'

const globalForFtc = globalThis as typeof globalThis & {
  __ftcCatalogCache?: FtcCacheStore
  __ftcCatalogInFlight?: Promise<FtcBrandSummary[]>
}

function getEncodedServiceKey(): string | null {
  const raw = process.env.DATA_GO_KR_API_KEY?.trim()
  if (!raw) return null
  return raw.includes('%') ? raw : encodeURIComponent(raw)
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '').trim()
}

function stripParentheses(value: string): string {
  return value.replace(/\([^)]*\)/g, '').trim()
}

async function fetchAllFtcPages<T>(baseUrl: string, year: string, encodedKey: string): Promise<T[]> {
  const pageSize = 5000
  const buildUrl = (pageNo: number) =>
    `${baseUrl}?serviceKey=${encodedKey}&pageNo=${pageNo}&numOfRows=${pageSize}&resultType=json&yr=${year}`

  const firstRes = await fetch(buildUrl(1), {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  })
  if (!firstRes.ok) {
    throw new Error(`FTC API HTTP ${firstRes.status}`)
  }

  const firstJson = (await firstRes.json()) as {
    resultCode?: string
    totalCount?: number
    items?: T[]
  }
  if (firstJson.resultCode !== '00' || !Array.isArray(firstJson.items)) {
    throw new Error(`FTC API error code: ${firstJson.resultCode ?? 'unknown'}`)
  }

  const totalCount = Number(firstJson.totalCount ?? firstJson.items.length)
  const totalPages = Math.min(Math.ceil(totalCount / pageSize), 5)

  if (totalPages <= 1) {
    return firstJson.items
  }

  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetch(buildUrl(i + 2), {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json: { resultCode?: string; items?: T[] } | null) =>
          json?.resultCode === '00' && Array.isArray(json.items) ? json.items : []
        )
        .catch(() => [] as T[])
    )
  )

  return [...firstJson.items, ...remaining.flat()]
}

async function buildFtcCatalog(): Promise<FtcBrandSummary[]> {
  const encodedKey = getEncodedServiceKey()
  if (!encodedKey) return []

  const [frcsItems, fntnItems] = await Promise.all([
    fetchAllFtcPages<RawFrcsItem>(
      'https://apis.data.go.kr/1130000/FftcBrandFrcsStatsService/getBrandFrcsStats',
      FTC_TARGET_YEAR,
      encodedKey
    ),
    fetchAllFtcPages<RawFntnItem>(
      'https://apis.data.go.kr/1130000/FftcBrandFntnStatsService/getBrandFntnStats',
      FTC_TARGET_YEAR,
      encodedKey
    ),
  ])

  const fntnMap = new Map<string, RawFntnItem>()
  const fntnByBrandMap = new Map<string, RawFntnItem>()
  for (const item of fntnItems) {
    const b = normalizeText(item.brandNm ?? '')
    const c = normalizeText(item.corpNm ?? '')
    if (b) {
      fntnMap.set(`${b}::${c}`, item)
      if (!fntnByBrandMap.has(b)) fntnByBrandMap.set(b, item)
    }
  }

  const records: FtcBrandSummary[] = []
  for (const item of frcsItems) {
    const brandName = (item.brandNm ?? '').trim()
    const hqName = (item.corpNm ?? '').trim()
    if (!brandName) continue

    const bKey = normalizeText(brandName)
    const cKey = normalizeText(hqName)
    const fntn = fntnMap.get(`${bKey}::${cKey}`) ?? fntnByBrandMap.get(bKey)

    const storeCount = Number(item.frcsCnt ?? 0)
    const newCount = Number(item.newFrcsRgsCnt ?? 0)
    const endCount = Number(item.ctrtEndCnt ?? 0)
    const cancelCount = Number(item.ctrtCncltnCnt ?? 0)
    const transferCount = Number(item.nmChgCnt ?? 0)
    const closureCount = endCount + cancelCount
    const denom = storeCount + closureCount
    const closureRatePct = denom > 0 ? Math.round((closureCount / denom) * 1000) / 10 : 0

    const annualAvgSalesWon = Math.round(Number(item.avrgSlsAmt ?? 0) * 1000)
    const monthlyAvgSalesWon = Math.round(annualAvgSalesWon / 12)
    const areaAvgSalesWon = Math.round(Number(item.arUnitAvrgSlsAmt ?? 0) * 1000)

    const franchiseFeeWon = Math.round(Number(fntn?.jngBzmnJngAmt ?? 0) * 1000)
    const educationFeeWon = Math.round(Number(fntn?.jngBzmnEduAmt ?? 0) * 1000)
    const depositWon = Math.round(Number(fntn?.jngBzmnAssrncAmt ?? 0) * 1000)
    const otherStartupFeeWon = Math.round(Number(fntn?.jngBzmnEtcAmt ?? 0) * 1000)
    const totalStartupCostWon = Math.round(Number(fntn?.smtnAmt ?? 0) * 1000)

    records.push({
      year: String(item.yr ?? FTC_TARGET_YEAR),
      brandName,
      hqName,
      categoryLarge: (item.indutyLclasNm ?? '').trim(),
      categoryMedium: (item.indutyMlsfcNm ?? '').trim(),
      storeCount,
      newCount,
      endCount,
      cancelCount,
      transferCount,
      closureCount,
      closureRatePct,
      annualAvgSalesWon,
      monthlyAvgSalesWon,
      areaAvgSalesWon,
      franchiseFeeWon,
      educationFeeWon,
      depositWon,
      otherStartupFeeWon,
      totalStartupCostWon,
    })
  }

  return records
}

export async function getFtcCatalog(): Promise<FtcBrandSummary[]> {
  const now = Date.now()
  if (globalForFtc.__ftcCatalogCache && globalForFtc.__ftcCatalogCache.expiresAt > now) {
    return globalForFtc.__ftcCatalogCache.data
  }

  if (globalForFtc.__ftcCatalogInFlight) {
    return globalForFtc.__ftcCatalogInFlight
  }

  globalForFtc.__ftcCatalogInFlight = buildFtcCatalog()
    .then((data) => {
      if (data.length > 0) {
        globalForFtc.__ftcCatalogCache = {
          data,
          expiresAt: Date.now() + CACHE_TTL_MS,
        }
      }
      return data
    })
    .catch((err) => {
      console.error('[FTC API] Failed to load catalog:', err)
      return globalForFtc.__ftcCatalogCache?.data ?? []
    })
    .finally(() => {
      globalForFtc.__ftcCatalogInFlight = undefined
    })

  return globalForFtc.__ftcCatalogInFlight
}

export async function searchFtcBrands(
  query: string,
  limit = 10
): Promise<FtcBrandSummary[]> {
  const q = normalizeText(query)
  if (!q) return []

  const catalog = await getFtcCatalog()
  if (catalog.length === 0) return []

  const scored: Array<{ score: number; item: FtcBrandSummary }> = []

  for (const item of catalog) {
    const normBrand = normalizeText(item.brandName)
    const normCore = normalizeText(stripParentheses(item.brandName))
    const normHq = normalizeText(item.hqName)

    if (!normBrand.includes(q) && !normHq.includes(q)) continue

    let matchScore = 0
    if (normCore === q || normBrand === q) matchScore = 1000
    else if (normCore.startsWith(q) || normBrand.startsWith(q)) matchScore = 500
    else if (normBrand.includes(q)) matchScore = 200
    else matchScore = 50

    // 같은 점수대에서는 가맹점 수가 많은 검증된 브랜드가 위로 오도록 가중치
    scored.push({
      score: matchScore * 100_000 + Math.min(item.storeCount, 99_999),
      item,
    })
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.item)
}

export async function findFtcBrandRecord(
  brandName: string,
  hqName?: string | null
): Promise<FtcBrandSummary | null> {
  const targetBrand = normalizeText(brandName)
  const targetCore = normalizeText(stripParentheses(brandName))
  const targetHq = hqName ? normalizeText(hqName) : ''
  if (!targetBrand) return null

  const catalog = await getFtcCatalog()
  if (catalog.length === 0) return null

  // 1) 브랜드명 + 법인명 모두 정확/핵심 일치
  if (targetHq) {
    const exactBoth = catalog.find((item) => {
      const b = normalizeText(item.brandName)
      const c = normalizeText(stripParentheses(item.brandName))
      const h = normalizeText(item.hqName)
      return (b === targetBrand || c === targetCore) && (h === targetHq || h.includes(targetHq) || targetHq.includes(h))
    })
    if (exactBoth) return exactBoth
  }

  // 2) 브랜드명 정확/핵심 일치 (매장수 최다)
  const exactMatches = catalog
    .filter((item) => {
      const b = normalizeText(item.brandName)
      const c = normalizeText(stripParentheses(item.brandName))
      return b === targetBrand || c === targetCore
    })
    .sort((a, b) => b.storeCount - a.storeCount)
  if (exactMatches[0]) return exactMatches[0]

  // 3) 부분 포함 일치 (2글자 이상인 경우, 매장수 최다)
  if (targetCore.length >= 2) {
    const partialMatches = catalog
      .filter((item) => {
        const c = normalizeText(stripParentheses(item.brandName))
        return c.includes(targetCore) || targetCore.includes(c)
      })
      .sort((a, b) => b.storeCount - a.storeCount)
    if (partialMatches[0]) return partialMatches[0]
  }

  return null
}
