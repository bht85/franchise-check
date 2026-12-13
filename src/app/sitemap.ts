import type { MetadataRoute } from 'next'
import { getTopFtcBrandsForSeo } from '@/lib/ftc-api'
import { getBrandCanonicalSlug } from '@/lib/brand-slug'

export const revalidate = 86400

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.fc-check.shop'
  const now = new Date()

  const staticRoutes: Array<{
    path: string
    priority: number
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  }> = [
    { path: '/', priority: 1.0, changeFrequency: 'daily' },
    { path: '/compare', priority: 0.9, changeFrequency: 'daily' },
    { path: '/area', priority: 0.9, changeFrequency: 'daily' },
    { path: '/grants', priority: 0.9, changeFrequency: 'daily' },
    { path: '/tools', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/pricing', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/resources', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/about', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/contact', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/terms', priority: 0.3, changeFrequency: 'monthly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'monthly' },
  ]

  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map((r) => ({
    url: `${baseUrl}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }))

  let brandEntries: MetadataRoute.Sitemap = []
  try {
    const topBrands = await getTopFtcBrandsForSeo(1000)
    const seenSlugs = new Set<string>()
    for (const b of topBrands) {
      const slug = getBrandCanonicalSlug(b.brandName)
      if (!slug || seenSlugs.has(slug)) continue
      seenSlugs.add(slug)
      brandEntries.push({
        url: `${baseUrl}/brand/${encodeURIComponent(slug)}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: b.storeCount >= 100 ? 0.8 : 0.6,
      })
    }
  } catch {
    brandEntries = []
  }

  return [...staticEntries, ...brandEntries]
}
