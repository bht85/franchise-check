import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack 호환 설정 (Next.js 16)
  turbopack: {},
  devIndicators: false,
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist', '@napi-rs/canvas'],
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', 'localhost:3001', 'fc-check.shop', 'www.fc-check.shop'],
    },
  },
  // Allow Cloudflare tunnel hostnames for dev mode
  allowedDevOrigins: ['fc-check.shop', 'www.fc-check.shop'],
}

export default nextConfig
