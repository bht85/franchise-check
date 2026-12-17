import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: '가맹계약 점검 세션 | 가맹검증',
  robots: { index: false, follow: false },
}

export default function SessionDetailLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
