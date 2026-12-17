import type { Metadata } from 'next'
import Script from 'next/script'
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
  title: '가맹검증 | 프랜차이즈 계약 전 실사·정보공개서 비교 플랫폼',
  description:
    '계약서에 사인하기 전에 본사 설명과 공정거래위원회 정보공개서 수치를 나란히 비교하세요. 프랜차이즈 창업비용·월평균 매출·폐점률·상권 밀집도·소상공인 지원금을 무료로 조회합니다.',
  keywords: [
    '가맹검증',
    '프랜차이즈 정보공개서',
    '프랜차이즈 창업비용',
    '가맹점 평균매출',
    '프랜차이즈 폐점률',
    '가맹계약서 체크리스트',
    '상권 밀집도 조회',
    '소상공인 지원금 공고',
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    title: '가맹검증 | 프랜차이즈 계약 전 실사·정보공개서 비교 플랫폼',
    description: '본사 설명과 공정위 정보공개서 실제 수치를 계약 전에 비교하고 미확인 위험을 점검하세요.',
    locale: 'ko_KR',
    type: 'website',
    siteName: '가맹검증',
    images: [{ url: '/images/hero-dossier.jpg', width: 1200, height: 900, alt: '가맹검증 계약 실사 자료' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '가맹검증 | 프랜차이즈 계약 전 실사·정보공개서 비교 플랫폼',
    description: '공정위 정보공개서 매출·창업비·폐점률·본사재무 비교 및 상권·지원금 무료 조회',
    images: ['/images/hero-dossier.jpg'],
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
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim()
  return (
    <html lang="ko" className={`${plusJakarta.variable} ${notoSansKR.variable} dark`}>
      <body
        className="font-sans antialiased bg-[#0B0C10] text-[#F8FAFC] selection:bg-amber-500/25 selection:text-amber-200"
        suppressHydrationWarning
      >
        {children}
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
              strategy="afterInteractive"
            />
            <Script id="fc-ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  )
}
