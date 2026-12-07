import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { isTrustedHost } from "@/lib/security"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const TEST_USER_ID = "00000000-0000-0000-0000-000000000000"

/**
 * Host Header Injection 방지가 적용된 안전한 기준 Origin 반환
 */
export function getRequestBaseUrl(request: Request): string {
  const candidateHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    ?.trim()

  if (candidateHost && isTrustedHost(candidateHost)) {
    const isLocalHost =
      candidateHost.startsWith("localhost") || candidateHost.startsWith("127.0.0.1")
    const protocol = isLocalHost ? "http" : "https"
    return `${protocol}://${candidateHost}`
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (configured) {
    try {
      return new URL(configured).origin
    } catch {
      // fallback below
    }
  }
  return "https://www.fc-check.shop"
}
