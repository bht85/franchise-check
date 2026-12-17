import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'

export const metadata: Metadata = {
  title: '회원가입 | 가맹검증',
  robots: { index: false, follow: true },
}

export default function SignupPage() {
  // 카카오 단일 로그인으로 통합되었으므로 /login으로 영구 리다이렉트
  permanentRedirect('/login')
}
