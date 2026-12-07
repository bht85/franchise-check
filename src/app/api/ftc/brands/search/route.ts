import { NextRequest, NextResponse } from 'next/server'
import { searchFtcBrands } from '@/lib/ftc-api'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? ''
  const limitParam = Number(req.nextUrl.searchParams.get('limit') ?? 8)
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 20) : 8

  if (q.length < 1) {
    return NextResponse.json({ brands: [] })
  }

  const brands = await searchFtcBrands(q, limit)
  return NextResponse.json({ brands })
}
