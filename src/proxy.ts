import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import {
  checkRateLimit,
  getClientIp,
  isMaliciousScannerUa,
  isSuspiciousProbePath,
  sanitizeRedirectPath,
} from '@/lib/security'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const ua = request.headers.get('user-agent')
  const rawHost = (request.headers.get('host') ?? '').split(':')[0].toLowerCase()

  // 0) non-www(fc-check.shop) → canonical www.fc-check.shop 1회 영구 리디렉션 (중복 호스트 제거)
  if (rawHost === 'fc-check.shop') {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.protocol = 'https:'
    redirectUrl.host = 'www.fc-check.shop'
    if (redirectUrl.pathname.length > 1 && redirectUrl.pathname.endsWith('/')) {
      redirectUrl.pathname = redirectUrl.pathname.slice(0, -1)
    }
    if (redirectUrl.pathname === '/brands') {
      redirectUrl.pathname = '/compare'
    }
    return NextResponse.redirect(redirectUrl, 308)
  }

  // 1) .env / .git / WordPress / PHP 등 취약점 스캐너 경로 및 공격 툴 즉시 차단
  if (isSuspiciousProbePath(pathname)) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' },
    })
  }
  if (isMaliciousScannerUa(ua)) {
    return new NextResponse('Forbidden', {
      status: 403,
      headers: { 'X-Robots-Tag': 'noindex' },
    })
  }

  // 2) API 엔드포인트 전역 IP 버스트 레이트리밋 (스크래핑·브루트포스 1차 방어)
  if (pathname.startsWith('/api/')) {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`proxy-api:${ip}`, 180, 60_000)
    if (!rl.allowed) {
      return NextResponse.json(
        { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rl.retryAfterSec),
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        }
      )
    }
    const apiRes = NextResponse.next()
    apiRes.headers.set('X-Robots-Tag', 'noindex, nofollow')
    return apiRes
  }

  const isAuthRoute = pathname === '/login' || pathname === '/signup'
  const isPublicRoute =
    pathname === '/' ||
    pathname === '/compare' ||
    pathname.startsWith('/compare/') ||
    pathname === '/brand' ||
    pathname.startsWith('/brand/') ||
    pathname === '/brands' ||
    pathname.startsWith('/brands/') ||
    pathname === '/area' ||
    pathname.startsWith('/area/') ||
    pathname === '/grants' ||
    pathname.startsWith('/grants/') ||
    pathname === '/pricing' ||
    pathname === '/privacy' ||
    pathname === '/about' ||
    pathname === '/contact' ||
    pathname === '/terms' ||
    pathname === '/resources' ||
    pathname === '/tools' ||
    pathname.startsWith('/tools/') ||
    pathname.startsWith('/workers/') ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/report/') ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml'

  // 공개 페이지는 미들웨어 Auth 왕복 없이 즉시 통과 (검색·필터 쿼리 파라미터 중복 URL은 noindex, follow 처리)
  if (isPublicRoute && !isAuthRoute) {
    const isParameterizedPublicTarget =
      pathname === '/compare' ||
      pathname === '/area' ||
      pathname === '/grants' ||
      pathname === '/tools' ||
      pathname.startsWith('/brand/')
    if (isParameterizedPublicTarget) {
      const hasFilterQuery = Array.from(request.nextUrl.searchParams.keys()).some(
        (k) => !k.startsWith('utm_') && k !== 'fbclid' && k !== 'gclid'
      )
      if (hasFilterQuery) {
        const paramRes = NextResponse.next()
        paramRes.headers.set('X-Robots-Tag', 'noindex, follow')
        return paramRes
      }
    }
    if (pathname.startsWith('/auth/') || pathname.startsWith('/report/')) {
      const privPublicRes = NextResponse.next()
      privPublicRes.headers.set('X-Robots-Tag', 'noindex, nofollow')
      return privPublicRes
    }
    return NextResponse.next()
  }

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'))

  // 비로그인 상태가 확실한 경우 즉시 리다이렉트 (쿼리 파라미터 보존 + 오픈 리다이렉트 방지 + noindex)
  if (!hasSupabaseCookie) {
    if (!isAuthRoute) {
      const targetPath = sanitizeRedirectPath(`${pathname}${request.nextUrl.search}`, '/dashboard')
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('redirect_to', targetPath)
      const redirectRes = NextResponse.redirect(loginUrl)
      redirectRes.headers.set('X-Robots-Tag', 'noindex, nofollow')
      redirectRes.cookies.set('fc_post_login_redirect', targetPath, {
        path: '/',
        maxAge: 600,
        sameSite: 'lax',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
      })
      return redirectRes
    }
    const authRes = NextResponse.next({
      request: { headers: request.headers },
    })
    authRes.headers.set('X-Robots-Tag', 'noindex, follow')
    return authRes
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data } = await supabase.auth.getClaims()
  const isAuthenticated = Boolean(data?.claims)

  if (!isAuthenticated && !isAuthRoute) {
    const targetPath = sanitizeRedirectPath(`${pathname}${request.nextUrl.search}`, '/dashboard')
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect_to', targetPath)
    const redirectRes = NextResponse.redirect(loginUrl)
    redirectRes.headers.set('X-Robots-Tag', 'noindex, nofollow')
    redirectRes.cookies.set('fc_post_login_redirect', targetPath, {
      path: '/',
      maxAge: 600,
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    })
    return redirectRes
  }

  if (isAuthenticated && isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    const authRedir = NextResponse.redirect(url)
    authRedir.headers.set('X-Robots-Tag', 'noindex, nofollow')
    return authRedir
  }

  supabaseResponse.headers.set(
    'X-Robots-Tag',
    isAuthRoute ? 'noindex, follow' : 'noindex, nofollow'
  )
  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|workers/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
