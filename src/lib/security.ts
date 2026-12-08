// ============================================================
// 중앙 보안 유틸리티 (CSRF 검증 · 슬라이딩 레이트리밋 · 파일 매직바이트 검증 · 입력 살균)
// ============================================================

interface RateBucket {
  count: number
  resetAt: number
}

const globalForSecurity = globalThis as typeof globalThis & {
  __fcRateBuckets?: Map<string, RateBucket>
  __fcLastRateCleanup?: number
}

const ALLOWED_EXACT_HOSTS = new Set([
  'fc-check.shop',
  'www.fc-check.shop',
  'franchise-check.vercel.app',
  'localhost:3000',
  'localhost:3001',
  '127.0.0.1:3000',
  '127.0.0.1:3001',
])

export function isTrustedHost(rawHost: string | null | undefined): boolean {
  if (!rawHost) return false
  const host = rawHost.trim().toLowerCase()
  if (!host || /[/\\@\s]/.test(host)) return false
  if (ALLOWED_EXACT_HOSTS.has(host)) return true

  // 프로젝트 전용 Vercel 프리뷰 도메인만 허용 (타인 vercel.app 도메인 차단)
  if (
    /^franchise-check(-[a-z0-9-]+)?-hobbys-projects-9c11c11d\.vercel\.app$/.test(host)
  ) {
    return true
  }
  return false
}

export function getClientIp(req: Request): string {
  // Vercel Edge가 강제로 설정하는 신뢰 헤더를 최우선 사용해 X-Forwarded-For 스푸핑 우회 방지
  const vercelXff = req.headers.get('x-vercel-forwarded-for')
  if (vercelXff) {
    const first = vercelXff.split(',')[0]?.trim()
    if (first) return first.slice(0, 64)
  }
  const cfIp = req.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp.slice(0, 64)
  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp.slice(0, 64)
  const xff = req.headers.get('x-forwarded-for')
  if (xff) {
    const first = xff.split(',')[0]?.trim()
    if (first) return first.slice(0, 64)
  }
  return 'unknown'
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  if (!globalForSecurity.__fcRateBuckets) {
    globalForSecurity.__fcRateBuckets = new Map()
  }
  const buckets = globalForSecurity.__fcRateBuckets

  // 주기적 만료 버킷 정리 (메모리 누수 방지)
  if (!globalForSecurity.__fcLastRateCleanup || now - globalForSecurity.__fcLastRateCleanup > 60_000) {
    globalForSecurity.__fcLastRateCleanup = now
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k)
    }
    if (buckets.size > 10_000) {
      buckets.clear()
    }
  }

  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { allowed: true, retryAfterSec: 0 }
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }

  existing.count += 1
  return { allowed: true, retryAfterSec: 0 }
}

/**
 * 상태 변경 요청(POST/PUT/PATCH/DELETE)에 대한 Same-Origin CSRF 방어
 */
export function verifySameOrigin(req: Request): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site')?.toLowerCase()
  if (secFetchSite === 'cross-site') {
    return false
  }

  const origin = req.headers.get('origin')
  if (origin) {
    try {
      const originHost = new URL(origin).host
      return isTrustedHost(originHost)
    } catch {
      return false
    }
  }

  const referer = req.headers.get('referer')
  if (referer) {
    try {
      const refererHost = new URL(referer).host
      return isTrustedHost(refererHost)
    } catch {
      return false
    }
  }

  // 브라우저 외 직접 호출 시 Sec-Fetch-Site가 없고 Origin/Referer도 없으면 거부 (단, same-origin 브라우저 요청 허용)
  return secFetchSite === 'same-origin'
}

export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\x00-\x1F\x7F]/.test(trimmed)
  ) {
    return fallback
  }
  const pathPart = trimmed.split('?')[0] ?? ''
  if (pathPart.includes('://') || pathPart.includes('\\')) {
    return fallback
  }
  return trimmed.slice(0, 500)
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim())
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLength)
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[\x00-\x1F\x7F/\\]/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/^\.+/, '')
    .trim()
  return (cleaned || 'document').slice(0, 100)
}

/**
 * MIME 헤더 위조 방지를 위한 실제 바이너리 매직 바이트 검증 (PDF / PNG / JPEG만 허용)
 */
export function detectVerifiedFileType(
  buffer: Buffer
): { mime: 'application/pdf' | 'image/png' | 'image/jpeg'; ext: 'pdf' | 'png' | 'jpg' } | null {
  if (buffer.length < 8) return null

  // %PDF- (25 50 44 46 2D)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mime: 'application/pdf', ext: 'pdf' }
  }

  // PNG (89 50 4E 47 0D 0A 1A 0A)
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' }
  }

  // JPEG (FF D8 FF)
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' }
  }

  return null
}

/**
 * 빈 문자열("") 매칭으로 인한 관리자 권한 우회 방지
 */
export function isAdminUser(email: string | null | undefined): boolean {
  if (!email) return false
  const normalizedUser = email.trim().toLowerCase()
  if (normalizedUser.length < 5 || !normalizedUser.includes('@')) return false

  const allowedAdmins = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length >= 5 && e.includes('@'))

  if (allowedAdmins.length === 0) return false
  return allowedAdmins.includes(normalizedUser)
}

/**
 * JSON-LD <script> 내부의 </script> 탈출 XSS 공격 원천 차단
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
}

const SUSPICIOUS_PROBE_REGEX =
  /(?:^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.svn(?:\/|$)|\.hg(?:\/|$)|\.aws(?:\/|$)|\.ssh(?:\/|$)|\.htaccess|\.htpasswd|\.ds_store|wp-admin(?:\/|$)|wp-login\.php|wp-content(?:\/|$)|wp-includes(?:\/|$)|xmlrpc\.php|phpmyadmin|adminer|cgi-bin(?:\/|$)|actuator(?:\/|$)|server-status)|(?:\.(?:php|asp|aspx|jsp|cgi|pl|bak|old|orig|swp|sql|tar|gz|zip))$/i

/**
 * .env / .git / WordPress / PHP 등 자동화 해킹 취약점 스캐닝 경로 탐지
 */
export function isSuspiciousProbePath(pathname: string): boolean {
  if (!pathname || pathname === '/') return false
  if (pathname.includes('..') || pathname.includes('\0')) return true
  return SUSPICIOUS_PROBE_REGEX.test(pathname)
}

const SEARCH_CRAWLER_UA_REGEX =
  /(?:googlebot|adsbot-google|mediapartners-google|google-inspectiontool|yeti|naver|daum|bingbot|msnbot|applebot|duckduckbot|slurp|kakaotalk-scrap|facebookexternalhit|twitterbot|linkedinbot)/i

const MALICIOUS_SCANNER_UA_REGEX =
  /(?:sqlmap|nikto|nuclei|acunetix|nessus|openvas|masscan|zgrab|dirbuster|gobuster|wpscan|wfuzz|hydra|havij|netsparker|appscan|burp|paros|python-httpx|scrapy|zmeu|morfeus|shodan)/i

export function isSearchEngineCrawler(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false
  return SEARCH_CRAWLER_UA_REGEX.test(userAgent)
}

export function isMaliciousScannerUa(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false
  if (isSearchEngineCrawler(userAgent)) return false
  return MALICIOUS_SCANNER_UA_REGEX.test(userAgent)
}
