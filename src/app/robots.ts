import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.fc-check.shop'
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/brand/', '/compare', '/area', '/grants', '/tools', '/pricing', '/resources', '/privacy'],
        disallow: ['/admin', '/api/', '/dashboard', '/profile', '/session/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
