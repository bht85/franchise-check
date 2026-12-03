import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const TEST_USER_ID = "00000000-0000-0000-0000-000000000000"

/**
 * Resolve the external origin from reverse-proxy headers (Vercel / Cloudflare) or request URL.
 */
export function getRequestBaseUrl(request: Request): string {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host")
  if (!host) {
    return new URL(request.url).origin
  }
  const isLocalHost = host.startsWith("localhost") || host.startsWith("127.0.0.1")
  const protocol = request.headers.get("x-forwarded-proto") || (isLocalHost ? "http" : "https")
  return `${protocol}://${host}`
}
