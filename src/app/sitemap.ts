import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.fc-check.shop'
  const now = new Date()

  const routes: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }> = [
    { path: '/', priority: 1.0, changeFrequency: 'daily' },
    { path: '/compare', priority: 0.9, changeFrequency: 'daily' },
    { path: '/area', priority: 0.9, changeFrequency: 'daily' },
    { path: '/grants', priority: 0.9, changeFrequency: 'daily' },
    { path: '/tools', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/pricing', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/resources', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'monthly' },
  ]

  return routes.map((r) => ({
    url: `${baseUrl}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }))
}
