// ============================================================
// 소상공인시장진흥공단 상가(상권)정보 Open API (sdsc2) 연동
// - 시·도 / 시·군·구 / 행정동 계층 조회 + 24시간 메모리 캐시
// - 행정동 동종 업종 영업 점포 수, 시·군·구 평균 대비 과밀 배수, 실제 영업 점포 샘플 분석
// ============================================================

const SDSC_BASE = 'https://apis.data.go.kr/B553077/api/open/sdsc2'
const REGION_TTL_MS = 24 * 60 * 60 * 1000
const ANALYSIS_TTL_MS = 60 * 60 * 1000

export interface AreaCategoryOption {
  id: string
  label: string
  paramKey: 'indsMclsCd' | 'indsSclsCd'
  code: string
  parentLclsCd: 'I2' | 'G2'
}

export const SDSC_CATEGORIES: AreaCategoryOption[] = [
  { id: 'cafe', label: '카페 · 커피', paramKey: 'indsSclsCd', code: 'I21201', parentLclsCd: 'I2' },
  { id: 'chicken', label: '치킨', paramKey: 'indsSclsCd', code: 'I21006', parentLclsCd: 'I2' },
  { id: 'bunsik', label: '김밥 · 분식', paramKey: 'indsSclsCd', code: 'I21007', parentLclsCd: 'I2' },
  { id: 'burger', label: '버거', paramKey: 'indsSclsCd', code: 'I21004', parentLclsCd: 'I2' },
  { id: 'pizza', label: '피자', paramKey: 'indsSclsCd', code: 'I21003', parentLclsCd: 'I2' },
  { id: 'bakery', label: '빵 · 도넛', paramKey: 'indsSclsCd', code: 'I21001', parentLclsCd: 'I2' },
  { id: 'dessert', label: '아이스크림 · 빙수', paramKey: 'indsSclsCd', code: 'I21008', parentLclsCd: 'I2' },
  { id: 'sandwich', label: '샌드위치 · 샐러드', paramKey: 'indsSclsCd', code: 'I21005', parentLclsCd: 'I2' },
  { id: 'korean', label: '한식', paramKey: 'indsMclsCd', code: 'I201', parentLclsCd: 'I2' },
  { id: 'beer', label: '생맥주 · 호프', paramKey: 'indsSclsCd', code: 'I21103', parentLclsCd: 'I2' },
  { id: 'cvs', label: '편의점', paramKey: 'indsSclsCd', code: 'G20405', parentLclsCd: 'G2' },
]

export interface RegionOption {
  code: string
  name: string
}

export interface StoreMapPoint {
  name: string
  roadStem: string
  address: string
  floor: string
  lat: number
  lon: number
  isChain: boolean
  chainName?: string
}

export interface RoadClusterItem {
  road: string
  count: number
  sharePct: number
}

export interface DongCompetitionAnalysis {
  adongCd: string
  signguCd: string
  categoryId: string
  categoryLabel: string
  dongStoreCount: number
  dongParentTotalCount: number
  categorySharePct: number
  sigunguStoreCount: number
  sigunguDongCount: number
  sigunguAvgPerDong: number
  densityRatio: number | null
  densityGrade: 'crowded' | 'moderate' | 'calm'
  densityLabel: string
  mapPoints: StoreMapPoint[]
  roadClusters: RoadClusterItem[]
  brandHits: Array<{ brand: string; count: number }>
}

const KNOWN_CHAIN_KEYWORDS = [
  '메가엠지씨',
  '메가커피',
  '컴포즈',
  '빽다방',
  '스타벅스',
  '이디야',
  '투썸',
  '더벤티',
  '매머드',
  '할리스',
  '폴바셋',
  '교촌',
  '비비큐',
  'BBQ',
  'BHC',
  '비에이치씨',
  '굽네',
  '푸라닭',
  '처갓집',
  '자담치킨',
  '60계',
  '엽기떡볶이',
  '신전떡볶이',
  '응급실',
  '맘스터치',
  '프랭크버거',
  '써브웨이',
  '맥도날드',
  '버거킹',
  '롯데리아',
  '파리바게뜨',
  '뚜레쥬르',
  '배스킨라빈스',
  '설빙',
  '요아정',
  '역전할머니맥주',
  'GS25',
  'CU',
  '세븐일레븐',
  '이마트24',
]

const globalForSdsc = globalThis as typeof globalThis & {
  __sdscRegionCache?: Map<string, { items: RegionOption[]; expiresAt: number }>
  __sdscAnalysisCache?: Map<string, { data: DongCompetitionAnalysis; expiresAt: number }>
}

function getEncodedKey(): string | null {
  const raw = process.env.DATA_GO_KR_API_KEY?.trim()
  if (!raw) return null
  return raw.includes('%') ? raw : encodeURIComponent(raw)
}

async function fetchSdscJson<T>(pathAndParams: string): Promise<{
  totalCount: number
  items: T[]
} | null> {
  const key = getEncodedKey()
  if (!key) return null
  const url = `${SDSC_BASE}${pathAndParams}&serviceKey=${key}&type=json`
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    })
    if (!res.ok) return null
    const json = (await res.json()) as {
      header?: { resultCode?: string }
      body?: { totalCount?: number; items?: T[] }
    }
    if (json.header?.resultCode !== '00') return null
    const items = Array.isArray(json.body?.items) ? json.body.items : []
    const totalCount = Number(json.body?.totalCount ?? items.length)
    return { totalCount, items }
  } catch {
    return null
  }
}

async function cachedRegions(
  cacheKey: string,
  fetcher: () => Promise<RegionOption[]>
): Promise<RegionOption[]> {
  const now = Date.now()
  if (!globalForSdsc.__sdscRegionCache) {
    globalForSdsc.__sdscRegionCache = new Map()
  }
  const cache = globalForSdsc.__sdscRegionCache
  const hit = cache.get(cacheKey)
  if (hit && hit.expiresAt > now) return hit.items

  const items = await fetcher()
  if (items.length > 0) {
    if (cache.size >= 400) {
      const oldest = cache.keys().next().value
      if (oldest) cache.delete(oldest)
    }
    cache.set(cacheKey, { items, expiresAt: now + REGION_TTL_MS })
  }
  return items
}

export async function fetchSidoList(): Promise<RegionOption[]> {
  return cachedRegions('sido', async () => {
    const res = await fetchSdscJson<{ ctprvnCd?: string; ctprvnNm?: string }>(
      '/baroApi?resId=dong&catId=mega'
    )
    if (!res) return []
    return res.items
      .filter((x) => x.ctprvnCd && x.ctprvnNm)
      .map((x) => ({ code: String(x.ctprvnCd), name: String(x.ctprvnNm) }))
      .sort((a, b) => a.code.localeCompare(b.code))
  })
}

export async function fetchSigunguList(ctprvnCd: string): Promise<RegionOption[]> {
  if (!/^\d{2}$/.test(ctprvnCd)) return []
  return cachedRegions(`sigungu:${ctprvnCd}`, async () => {
    const res = await fetchSdscJson<{ signguCd?: string; signguNm?: string }>(
      `/baroApi?resId=dong&catId=cty&ctprvnCd=${encodeURIComponent(ctprvnCd)}`
    )
    if (!res) return []
    return res.items
      .filter((x) => x.signguCd && x.signguNm)
      .map((x) => ({ code: String(x.signguCd), name: String(x.signguNm) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  })
}

export async function fetchDongList(signguCd: string): Promise<RegionOption[]> {
  if (!/^\d{5}$/.test(signguCd)) return []
  return cachedRegions(`dong:${signguCd}`, async () => {
    const res = await fetchSdscJson<{ adongCd?: string; adongNm?: string }>(
      `/baroApi?resId=dong&catId=admi&signguCd=${encodeURIComponent(signguCd)}`
    )
    if (!res) return []
    return res.items
      .filter((x) => x.adongCd && x.adongNm)
      .map((x) => ({ code: String(x.adongCd), name: String(x.adongNm) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  })
}

interface RawStoreItem {
  bizesNm?: string
  brchNm?: string
  indsSclsNm?: string
  indsMclsNm?: string
  rdnm?: string
  rdnmAdr?: string
  lnoAdr?: string
  flrNo?: string
  lon?: number | string
  lat?: number | string
}

function extractRoadStem(rdnm?: string, rdnmAdr?: string): string {
  const base = String(rdnm ?? '').trim()
  let streetToken = base ? base.split(/\s+/).pop() ?? '' : ''
  if (!streetToken && rdnmAdr) {
    const parts = String(rdnmAdr).trim().split(/\s+/)
    streetToken =
      parts.find((p) => /(?:대로|로|길)(?:\d+길)?$/.test(p) && !p.endsWith('구')) ?? ''
  }
  if (!streetToken) return ''
  // '와우산로21길' -> '와우산로' 로 간선 도로 기준 군집화
  const majorMatch = streetToken.match(/^(.+?(?:대로|로))/)
  return majorMatch ? majorMatch[1] : streetToken
}

function matchKnownChain(bizesNm: string): string | undefined {
  const upperName = bizesNm.toUpperCase()
  for (const kw of KNOWN_CHAIN_KEYWORDS) {
    if (upperName.includes(kw.toUpperCase())) {
      if (kw === '메가엠지씨') return '메가커피'
      if (kw === '비에이치씨') return 'BHC'
      if (kw === '비비큐') return 'BBQ'
      return kw
    }
  }
  return undefined
}

export async function analyzeDongCompetition(params: {
  signguCd: string
  adongCd: string
  categoryId: string
}): Promise<DongCompetitionAnalysis | null> {
  const { signguCd, adongCd, categoryId } = params
  if (!/^\d{5}$/.test(signguCd) || !/^\d{8,10}$/.test(adongCd)) return null

  const cat = SDSC_CATEGORIES.find((c) => c.id === categoryId) ?? SDSC_CATEGORIES[0]
  const cacheKey = `${adongCd}:${cat.id}`
  const now = Date.now()
  if (!globalForSdsc.__sdscAnalysisCache) {
    globalForSdsc.__sdscAnalysisCache = new Map()
  }
  const cache = globalForSdsc.__sdscAnalysisCache
  const cached = cache.get(cacheKey)
  if (cached && cached.expiresAt > now) {
    return cached.data
  }

  const catQuery = `${cat.paramKey}=${encodeURIComponent(cat.code)}`
  const [dongCatRes, dongParentRes, guCatRes, dongsInGu] = await Promise.all([
    fetchSdscJson<RawStoreItem>(
      `/storeListInDong?divId=adongCd&key=${encodeURIComponent(adongCd)}&${catQuery}&numOfRows=60&pageNo=1`
    ),
    fetchSdscJson<RawStoreItem>(
      `/storeListInDong?divId=adongCd&key=${encodeURIComponent(adongCd)}&indsLclsCd=${cat.parentLclsCd}&numOfRows=1&pageNo=1`
    ),
    fetchSdscJson<RawStoreItem>(
      `/storeListInDong?divId=signguCd&key=${encodeURIComponent(signguCd)}&${catQuery}&numOfRows=1&pageNo=1`
    ),
    fetchDongList(signguCd),
  ])

  if (!dongCatRes) return null

  const dongStoreCount = dongCatRes.totalCount
  const dongParentTotalCount = dongParentRes?.totalCount ?? dongStoreCount
  const categorySharePct =
    dongParentTotalCount > 0
      ? Math.round((dongStoreCount / dongParentTotalCount) * 1000) / 10
      : 0

  const sigunguStoreCount = guCatRes?.totalCount ?? dongStoreCount
  const sigunguDongCount = Math.max(1, dongsInGu.length)
  const sigunguAvgPerDong = Math.round((sigunguStoreCount / sigunguDongCount) * 10) / 10
  const densityRatio =
    sigunguAvgPerDong > 0
      ? Math.round((dongStoreCount / sigunguAvgPerDong) * 10) / 10
      : null

  let densityGrade: 'crowded' | 'moderate' | 'calm' = 'moderate'
  let densityLabel = '시·군·구 평균 수준'
  if (densityRatio !== null && densityRatio >= 1.6 && dongStoreCount >= 15) {
    densityGrade = 'crowded'
    densityLabel = '고밀도 경쟁 상권 (과밀 주의)'
  } else if (densityRatio !== null && densityRatio <= 0.75) {
    densityGrade = 'calm'
    densityLabel = '평균 대비 여유 상권'
  }

  // 60개 표본의 좌표·간선도로 군집·프랜차이즈 분포를 단일 루프로 산출 (추가 API 호출 0회)
  const mapPoints: StoreMapPoint[] = []
  const roadCountMap = new Map<string, number>()
  const brandCountMap = new Map<string, number>()

  for (const it of dongCatRes.items) {
    const rawName = String(it.bizesNm ?? '').trim()
    const branch = String(it.brchNm ?? '').trim()
    const fullName = branch ? `${rawName} (${branch})` : rawName
    const chainName = matchKnownChain(rawName)
    if (chainName) {
      brandCountMap.set(chainName, (brandCountMap.get(chainName) ?? 0) + 1)
    }

    const roadStem = extractRoadStem(it.rdnm, it.rdnmAdr)
    if (roadStem) {
      roadCountMap.set(roadStem, (roadCountMap.get(roadStem) ?? 0) + 1)
    }

    const lat = Number(it.lat)
    const lon = Number(it.lon)
    if (
      rawName &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat > 32 &&
      lat < 40 &&
      lon > 123 &&
      lon < 133
    ) {
      mapPoints.push({
        name: fullName,
        roadStem: roadStem || '기타 골목',
        address: String(it.rdnmAdr || it.lnoAdr || '').trim(),
        floor: String(it.flrNo ?? '').trim(),
        lat,
        lon,
        isChain: Boolean(chainName),
        ...(chainName ? { chainName } : {}),
      })
    }
  }

  const totalRoadBase = Math.max(1, dongCatRes.items.length)
  const roadClusters: RoadClusterItem[] = Array.from(roadCountMap.entries())
    .map(([road, count]) => ({
      road,
      count,
      sharePct: Math.round((count / totalRoadBase) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  const brandHits = Array.from(brandCountMap.entries())
    .map(([brand, count]) => ({ brand, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)

  const data: DongCompetitionAnalysis = {
    adongCd,
    signguCd,
    categoryId: cat.id,
    categoryLabel: cat.label,
    dongStoreCount,
    dongParentTotalCount,
    categorySharePct,
    sigunguStoreCount,
    sigunguDongCount,
    sigunguAvgPerDong,
    densityRatio,
    densityGrade,
    densityLabel,
    mapPoints,
    roadClusters,
    brandHits,
  }

  if (cache.size >= 300) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
  cache.set(cacheKey, { data, expiresAt: now + ANALYSIS_TTL_MS })
  return data
}
