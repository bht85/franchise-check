import type { Metadata } from 'next'
import LoginClient from '@/components/auth/LoginClient'

export const metadata: Metadata = {
  title: '로그인 · 카카오 3초 시작 | 가맹검증',
  description:
    '카카오톡 간편 로그인으로 내 브랜드 계약 검증 내역과 PDF 서류 스캔 결과를 안전하게 저장하세요.',
  alternates: { canonical: '/login' },
  robots: { index: false, follow: true },
}

export default function LoginPage() {
  return <LoginClient />
}
