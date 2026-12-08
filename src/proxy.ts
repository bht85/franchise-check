import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { sanitizeRedirectPath } from '@/lib/security'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isAuthRoute = pathname === '/login' || pathname === '/signup'
  const isPublicRoute =
    pathname === '/' ||
    pathname === '/compare' ||
    pathname.startsWith('/compare/') ||
    pathname === '/brand' ||
    pathname.startsWith('/brand/') ||
    pathname === '/area' ||
    pathname.startsWith('/area/') ||
    pathname === '/grants' ||
    pathname.startsWith('/grants/') ||
    pathname === '/pricing' ||
    pathname === '/privacy' ||
    pathname === '/resources' ||
    pathname === '/tools' ||
    pathname.startsWith('/tools/') ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/report/') ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml'

  // 공개 페이지와 API 라우트는 미들웨어 Auth 왕복을 생략
  if (pathname.startsWith('/api/') || (isPublicRoute && !isAuthRoute)) {
    return NextResponse.next({
      request: { headers: request.headers },
    })
  }

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'))

  // 비로그인 상태가 확실한 경우 즉시 리다이렉트 (쿼리 파라미터 보존 + 오픈 리다이렉트 방지)
  if (!hasSupabaseCookie) {
    if (!isAuthRoute) {
      const targetPath = sanitizeRedirectPath(`${pathname}${request.nextUrl.search}`, '/dashboard')
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('redirect_to', targetPath)
      const redirectRes = NextResponse.redirect(loginUrl)
      redirectRes.cookies.set('fc_post_login_redirect', targetPath, {
        path: '/',
        maxAge: 600,
        sameSite: 'lax',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
      })
      return redirectRes
    }
    return NextResponse.next({
      request: { headers: request.headers },
    })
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
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
