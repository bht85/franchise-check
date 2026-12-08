import type { Metadata } from 'next'
import { Noto_Sans_KR, Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'

const notoSansKR = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-noto-sans-kr',
  display: 'swap',
})

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://www.fc-check.shop'),
  title: '가맹검증 | 프랜차이즈 계약 전 실사 플랫폼',
  description:
    '계약서에 사인하기 전에, 본사가 말한 것부터 하나씩 확인하세요. 정보공개서와 계약서 수치를 비교하고 미확인 항목을 정리합니다.',
  openGraph: {
    title: '가맹검증 | 프랜차이즈 계약 전 실사 플랫폼',
    description: '본사 설명과 실제 서류의 차이를 계약 전에 확인하세요.',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/images/hero-dossier.jpg', width: 1200, height: 900, alt: '가맹검증 계약 실사 자료' }],
  },
  verification: {
    google: 'C51LGvVzwpBT-B9NMyUjylNX8iTqR7SaM9x_sGJi6DM',
    other: {
      'naver-site-verification': 'e37523555c5889274cae81d9a3d2b6f7c3d9ad76',
    },
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko" className={`${plusJakarta.variable} ${notoSansKR.variable} dark`}>
      <body
        className="font-sans antialiased bg-[#0B0C10] text-[#F8FAFC] selection:bg-amber-500/25 selection:text-amber-200"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  )
}
