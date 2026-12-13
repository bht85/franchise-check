import { NextRequest, NextResponse } from 'next/server'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { getBrandCanonicalSlug } from '@/lib/brand-slug'

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw.trim()
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params
  const decoded = safeDecode(slug)
  if (!decoded) {
    return NextResponse.redirect(new URL('/compare', req.url), 301)
  }

  const matched = await findFtcBrandRecord(decoded).catch(() => null)
  const canonicalSlug = matched
    ? getBrandCanonicalSlug(matched.brandName)
    : getBrandCanonicalSlug(decoded)

  return NextResponse.redirect(
    new URL(`/brand/${encodeURIComponent(canonicalSlug || decoded)}`, req.url),
    301
  )
}
