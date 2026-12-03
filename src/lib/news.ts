import { unstable_cache } from 'next/cache'
import { XMLParser } from 'fast-xml-parser'

export interface GoogleNewsItem {
  title: string
  link: string
  pubDate: string
  source: string
}

function getCleanTitle(title: string): string {
  const lastDashIndex = title.lastIndexOf(' - ')
  return lastDashIndex > -1 ? title.substring(0, lastDashIndex).trim() : title.trim()
}

function isDuplicate(title: string, existingTitles: string[]): boolean {
  const cleanTitle = getCleanTitle(title)

  for (const existing of existingTitles) {
    const cleanExisting = getCleanTitle(existing)
    if (cleanTitle === cleanExisting) return true

    const words1 = cleanTitle.split(/\s+/).filter((w) => w.length > 1)
    const words2 = cleanExisting.split(/\s+/).filter((w) => w.length > 1)

    let matchCount = 0
    for (const w of words1) {
      if (words2.includes(w)) matchCount++
    }

    const minLength = Math.min(words1.length, words2.length)
    if (minLength > 3 && matchCount / minLength >= 0.7) {
      return true
    }
  }
  return false
}

async function fetchGoogleNewsUncached(query: string, limit = 3): Promise<GoogleNewsItem[]> {
  if (!query.trim()) return []
  try {
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`,
      { signal: AbortSignal.timeout(1800) }
    )
    if (!res.ok) return []
    const xml = await res.text()

    const parser = new XMLParser()
    const parsed = parser.parse(xml)
    const rawItems = parsed?.rss?.channel?.item
    const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : []

    const result: GoogleNewsItem[] = []
    const existingTitles: string[] = []

    for (const item of items) {
      if (result.length >= limit) break
      const title = typeof item.title === 'string' ? item.title : ''
      if (!title || isDuplicate(title, existingTitles)) continue

      existingTitles.push(title)
      result.push({
        title,
        link: String(item.link ?? ''),
        pubDate: String(item.pubDate ?? ''),
        source:
          typeof item.source === 'string'
            ? item.source
            : typeof item.source?.['#text'] === 'string'
            ? item.source['#text']
            : 'Google 뉴스',
      })
    }

    return result
  } catch {
    return []
  }
}

export const getCachedGoogleNews = unstable_cache(
  async (query: string) => fetchGoogleNewsUncached(query, 3),
  ['google-news-rss-v1'],
  { revalidate: 3600 }
)
