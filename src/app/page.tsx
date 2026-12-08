import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Check, X, Calculator, Scale, MapPin, Landmark } from 'lucide-react'
import { HeroEntrance, Reveal } from '@/components/ui/MotionPrimitives'
import PublicBrandLookup from '@/components/home/PublicBrandLookup'
import { findFtcBrandRecord } from '@/lib/ftc-api'
import { safeJsonLd } from '@/lib/security'

export const revalidate = 86400

const COMPARISON_ITEMS = [
  {
    title: '본사 말과 서류가 같은가요?',
    detail: '상담에서 들은 로열티·인테리어비·예상 매출을 정보공개서 수치와 나란히 대조합니다.',
  },
  {
    title: '빠진 확인 항목이 남아 있나요?',
    detail: '모른 채 지나치기 쉬운 위약금, 영업지역 보호, 필수 구매 품목 누락을 잡아냅니다.',
  },
  {
    title: '본사에 무엇을 다시 물어야 하나요?',
    detail: '미확인 항목과 불일치 내용을 바탕으로 담당자에게 보낼 질문 문장을 자동으로 만듭니다.',
  },
] as const

const FLOW_STEPS = [
  {
    step: '01',
    title: '창업 자금과 상담 내용 기록',
    rows: [
      { label: '나의 자본 기준', text: '자기자본, 대출 계획, 월 목표 수익 정리' },
      { label: '본사 구두 설명', text: '상담일, 담당자, 상담에서 들은 조건 입력' },
    ],
  },
  {
    step: '02',
    title: '비용과 매출, 계약조건 검증',
    rows: [
      { label: '투자금·고정비', text: '가맹비, 평당 인테리어, 별도 공사, 월 고정비 점검' },
      { label: '매출·계약·점주', text: '산정서 유무, 위약금, 영업지역, 실제 점주 확인' },
    ],
  },
  {
    step: '03',
    title: 'PDF 대조와 본사 질문지 생성',
    rows: [
      { label: 'AI 서류 스캔', text: '정보공개서와 가맹계약서 속 주의 조항 탐지' },
      { label: '최종 실사 리포트', text: '미확인 목록과 카톡·문자용 재확인 질문 제공' },
    ],
  },
] as const

const PRINCIPLES = {
  doList: [
    '본사 설명과 정보공개서 수치의 차이를 객관적으로 표시합니다',
    '계약 전 미확인 항목을 누락 없이 목록으로 정리합니다',
    '본사에 서면으로 다시 물어볼 질문 문장을 생성합니다',
  ],
  dontList: [
    '특정 브랜드를 추천하거나 순위를 매기지 않습니다',
    '법률 자문이나 위법 여부 판단을 대신하지 않습니다',
    '본사 광고나 제휴 홍보를 싣지 않습니다',
    '입력되지 않은 정보를 AI가 임의로 만들어내지 않습니다',
  ],
} as const

const POPULAR_SEO_BRANDS = [
  '메가엠지씨커피(MEGA MGC COFFEE)',
  '컴포즈커피(COMPOSE COFFEE)',
  '빽다방',
  '더벤티',
  '교촌치킨',
  '비에이치씨(BHC)',
  '비비큐(BBQ)',
  '동대문엽기떡볶이',
  '맘스터치',
  '요아정',
  '이디야커피',
  '파리바게뜨',
] as const

const HOME_FAQ_ITEMS = [
  {
    q: '프랜차이즈 정보공개서란 무엇이고 어디서 확인하나요?',
    a: '정보공개서는 공정거래위원회에 등록되는 공식 문서로 가맹점 수, 폐점률, 평균 매출, 초기 창업비용, 본사 재무와 법 위반 이력이 담겨 있습니다. 가맹검증에서 브랜드명을 검색하면 공식 수치를 바로 확인할 수 있습니다.',
  },
  {
    q: '예상매출액 산정서는 꼭 문서로 받아야 하나요?',
    a: '가맹점 100개 이상 등 중대형 가맹본부는 가맹계약 체결 14일 전까지 점포 예정지 기준 예상매출액 산정서를 서면으로 제공할 법적 의무가 있습니다. 구두 설명만 듣고 서명하는 것은 위험합니다.',
  },
  {
    q: '로그인 없이 무료로 볼 수 있는 범위는 어디까지인가요?',
    a: '브랜드 한눈에 비교표, 브랜드별 정보공개서 상세, 우리 동네 상권 밀집도, 소상공인 지원금 공고, 실수익·창업비 계산기는 로그인 없이 무제한 무료입니다. 개인 맞춤형 59항목 계약 검증은 기본 3개 브랜드까지 무료로 제공됩니다.',
  },
] as const

export default async function LandingPage() {
  const defaultBrand = await findFtcBrandRecord('메가커피').catch(() => null)
  const homeJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: '가맹검증',
      url: 'https://www.fc-check.shop',
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://www.fc-check.shop/compare?brands={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: HOME_FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ]

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(homeJsonLd) }}
      />
      {/* 고정 헤더 + 모바일 빠른 메뉴 */}
      <header className="sticky top-0 z-40 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl h-16 mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-white/15"
            />
            <span className="font-bold text-[17px] tracking-tight text-white">가맹검증</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]">
            <Link href="/compare" className="text-[#F59E0B] font-semibold hover:text-[#FBBF24] transition-colors">
              브랜드 비교표
            </Link>
            <Link href="/area" className="hover:text-white transition-colors">
              상권 밀집도
            </Link>
            <Link href="/grants" className="hover:text-white transition-colors">
              지원금 공고
            </Link>
            <Link href="/tools" className="hover:text-white transition-colors">
              무료 계산기
            </Link>
            <Link href="#capabilities" className="hover:text-white transition-colors">
              핵심 점검
            </Link>
            <Link href="#how-it-works" className="hover:text-white transition-colors">
              진행 과정
            </Link>
            <Link href="/pricing" className="hover:text-white transition-colors">
              이용 안내
            </Link>
          </nav>

          <Link
            href="/login"
            className="shrink-0 whitespace-nowrap text-sm font-semibold text-white bg-white/8 hover:bg-white/14 border border-white/12 px-4 py-2 rounded-xl transition-all active:scale-[0.98]"
          >
            로그인
          </Link>
        </div>

        {/* 모바일 전용 빠른 접근 바 */}
        <nav className="md:hidden border-t border-white/8 px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Link
            href="/compare"
            className="px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40 whitespace-nowrap"
          >
            브랜드 비교표
          </Link>
          <Link
            href="/area"
            className="px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-semibold text-[#CBD5E1] bg-white/6 border border-white/10 hover:text-white whitespace-nowrap"
          >
            상권 밀집도
          </Link>
          <Link
            href="/grants"
            className="px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-semibold text-[#CBD5E1] bg-white/6 border border-white/10 hover:text-white whitespace-nowrap"
          >
            지원금 공고
          </Link>
          <Link
            href="/tools"
            className="px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-semibold text-[#CBD5E1] bg-white/6 border border-white/10 hover:text-white whitespace-nowrap"
          >
            무료 계산기
          </Link>
          <Link
            href="/pricing"
            className="px-3.5 py-1.5 min-h-[34px] inline-flex items-center rounded-full text-[13px] font-semibold text-[#CBD5E1] hover:text-white whitespace-nowrap"
          >
            이용 안내
          </Link>
        </nav>
      </header>

      {/* 히어로 (다미앤 01 스타일 풀블리드 다크 포토 + 키워드 앰버 하이라이트) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-16 sm:pt-12 sm:pb-24">
        <div className="relative rounded-3xl border border-white/10 overflow-hidden bg-[#12141B] shadow-[0_32px_80px_-28px_rgba(0,0,0,0.85)]">
          <div className="absolute inset-0 pointer-events-none select-none">
            <Image
              src="/images/hero-dusk-storefront.jpg"
              alt="가맹점 계약 전 상권과 서류를 살피는 예비 창업자"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1152px"
              className="object-cover object-center opacity-55"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(95deg, rgba(11,12,16,0.96) 0%, rgba(11,12,16,0.86) 48%, rgba(11,12,16,0.42) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 px-6 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20 max-w-2xl">
            <HeroEntrance delay={0}>
              <div className="mb-6">
                <span className="text-3xl sm:text-4xl font-black text-[#F59E0B] tabular-nums leading-none">
                  01
                </span>
                <span className="text-xs font-medium text-[#717784] tabular-nums ml-1.5">/ 04</span>
                <p className="text-xs font-medium text-[#9CA3AF] mt-1.5">
                  프랜차이즈 계약 전 실사 체크업
                </p>
              </div>
            </HeroEntrance>

            <HeroEntrance delay={0.06}>
              <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.2] mb-5 break-keep">
                계약서에 도장 찍기 전,
                <br />
                <span className="text-[#F59E0B]">본사 말과 서류</span>가 같나요?
              </h1>
            </HeroEntrance>

            <HeroEntrance delay={0.12}>
              <p className="text-base sm:text-lg text-[#CBD5E1] leading-relaxed max-w-[42ch] mb-8 break-keep">
                상담에서 들은 매출·비용 설명과 실제 정보공개서 수치를 비교하고, 빠진 확인 항목과 본사 질문지를 정리해 드립니다.
              </p>
            </HeroEntrance>

            <HeroEntrance delay={0.18}>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/session/new"
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap bg-[#F59E0B] text-[#0B0C10] px-6 py-3.5 rounded-xl font-bold text-base hover:bg-[#FBBF24] transition-all active:scale-[0.98]"
                >
                  가맹계약 검증 시작하기
                  <ArrowRight size={18} />
                </Link>
                <Link
                  href="/tools"
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap bg-[#161820]/90 border border-[#F59E0B]/40 text-[#F8FAFC] px-6 py-3.5 rounded-xl font-semibold text-base hover:border-[#F59E0B] hover:text-[#F59E0B] transition-all active:scale-[0.98]"
                >
                  <Calculator size={17} className="text-[#F59E0B]" />
                  로그인 없이 실수익 10초 계산
                </Link>
              </div>
            </HeroEntrance>
          </div>
        </div>

        {/* 비로그인 공정위 공식 브랜드 데이터 즉시 조회 + 동종 업종 평균 비교 */}
        <PublicBrandLookup initialBrand={defaultBrand} />

        {/* 비로그인 무료 실전 도구 4종 쇼케이스 (공공 API + 실전 계산기 직접 연결) */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              icon: Scale,
              href: '/compare',
              badge: '공정위 API 비교',
              title: '브랜드 한눈에 비교표',
              desc: '관심 브랜드 최대 4곳의 매출·폐점률·창업비·본사 재무·법 위반 이력을 나란히 비교',
              cta: '브랜드 비교하기',
            },
            {
              icon: MapPin,
              href: '/area',
              badge: '소진공 상권 API',
              title: '동네 상권 경쟁 밀집도',
              desc: '점포를 낼 행정동에 동일 업종과 경쟁 프랜차이즈가 얼마나 몰려 있는지 즉시 조회',
              cta: '내 동네 상권 보기',
            },
            {
              icon: Landmark,
              href: '/grants',
              badge: '기업마당 API',
              title: '소상공인 지원금 · 정책자금',
              desc: '예비창업·정책자금·폐업/재도전 공고 중 지금 신청 가능한 소상공인 맞춤 사업만 필터링',
              cta: '맞춤 지원사업 보기',
            },
            {
              icon: Calculator,
              href: '/tools',
              badge: '무료 · 비로그인',
              title: '실수익 · 창업비 · 배달 계산기',
              desc: '원가·월세·인건비·별도공사·배달 수수료를 뺀 실제 월 순수익과 원금 회수 개월 수 계산',
              cta: '10초 만에 계산하기',
            },
          ].map((tool) => {
            const Icon = tool.icon
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="group rounded-2xl bg-[#13151C] border border-white/10 hover:border-[#F59E0B]/50 p-5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
                      <Icon size={18} />
                    </div>
                    <span className="text-[11px] font-bold text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/25 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                      {tool.badge}
                    </span>
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-white group-hover:text-[#F59E0B] transition-colors mb-1.5 break-keep">
                    {tool.title}
                  </h2>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep">{tool.desc}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between text-xs font-semibold text-[#CBD5E1] group-hover:text-[#F59E0B]">
                  <span>{tool.cta}</span>
                  <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 섹션 2: 다미앤 03 스타일 (좌측 에디토리얼 비주얼 + 우측 앰버 바 3열 체크리스트) */}
      <section id="capabilities" className="border-t border-white/10 bg-[#0E1016] py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <Reveal className="lg:col-span-5">
              <div className="relative rounded-2xl border border-white/10 overflow-hidden bg-[#13151C]">
                <Image
                  src="/images/questions/q-owner-review.jpg"
                  alt="식당 테이블에서 본사 설명과 수치를 점검하는 창업자"
                  width={1200}
                  height={675}
                  className="w-full h-auto object-cover aspect-[16/10] opacity-85"
                />
                <div className="p-5 border-t border-white/10 bg-[#13151C]">
                  <p className="text-xs font-bold text-[#F59E0B] mb-1">서류 대조 핵심</p>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed break-keep">
                    &ldquo;평균 매출 4천만원&rdquo;이라는 상담 설명이 전체 매장 평균인지, 일부 상위 매장 기준인지부터 가려냅니다.
                  </p>
                </div>
              </div>
            </Reveal>

            <div className="lg:col-span-7">
              <Reveal>
                <div className="mb-8">
                  <div className="flex items-baseline mb-2">
                    <span className="text-2xl font-black text-[#F59E0B] tabular-nums">02</span>
                    <span className="text-xs text-[#717784] tabular-nums ml-1.5">/ 04</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight break-keep">
                    답변과 서류에서 <span className="text-[#F59E0B]">근거</span>를 열어 보세요
                  </h2>
                </div>
              </Reveal>

              <div className="divide-y divide-white/10 border-t border-b border-white/10">
                {COMPARISON_ITEMS.map((item, idx) => (
                  <Reveal key={item.title} delay={idx * 0.06}>
                    <div className="py-5 sm:py-6">
                      <div className="border-l-2 border-[#F59E0B] pl-4">
                        <h3 className="text-base sm:text-lg font-bold text-white mb-1.5 break-keep">
                          {item.title}
                        </h3>
                        <p className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 섹션 3: 다미앤 02/04 스타일 다크 반투명 구조화 카드 그리드 */}
      <section id="how-it-works" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal className="max-w-xl mb-12">
            <div className="flex items-baseline mb-2">
              <span className="text-2xl font-black text-[#F59E0B] tabular-nums">03</span>
              <span className="text-xs text-[#717784] tabular-nums ml-1.5">/ 04</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-3 break-keep">
              실제 창업 순서대로 <span className="text-[#F59E0B]">3단계</span> 점검
            </h2>
            <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
              3분 빠른 진단으로 핵심 위험을 먼저 파악한 뒤, 필요한 영역만 골라 정밀하게 확인합니다.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {FLOW_STEPS.map((block, idx) => (
              <Reveal key={block.step} delay={idx * 0.06}>
                <div className="h-full rounded-2xl bg-[#13151C] border border-white/10 p-6 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-2xl font-black text-[#F59E0B] tabular-nums">{block.step}</span>
                    <span className="text-[11px] font-semibold text-[#717784]">STEP</span>
                  </div>
                  <h3 className="text-lg font-bold text-white mb-5 break-keep">{block.title}</h3>

                  <div className="mt-auto space-y-3">
                    {block.rows.map((row) => (
                      <div
                        key={row.label}
                        className="rounded-xl bg-[#181B24] border border-white/8 p-3.5"
                      >
                        <p className="text-xs font-bold text-[#F59E0B] mb-1">{row.label}</p>
                        <p className="text-sm text-[#E2E8F0] leading-snug break-keep">{row.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 섹션 4: 원칙 비교 (다미앤 04/05 스타일) */}
      <section className="border-t border-white/10 bg-[#0E1016] py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal className="max-w-xl mb-12">
            <div className="flex items-baseline mb-2">
              <span className="text-2xl font-black text-[#F59E0B] tabular-nums">04</span>
              <span className="text-xs text-[#717784] tabular-nums ml-1.5">/ 04</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-3 break-keep">
              가맹검증이 지키는 <span className="text-[#F59E0B]">중립 원칙</span>
            </h2>
            <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
              본사 광고나 브랜드 추천 없이, 계약 전 확인 누락을 막는 기준만 제공합니다.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Reveal delay={0.04}>
              <div className="h-full rounded-2xl bg-[#13151C] border border-white/10 p-6 sm:p-8">
                <p className="text-xs font-bold text-[#F59E0B] mb-5">이 서비스가 하는 일</p>
                <ul className="divide-y divide-white/8">
                  {PRINCIPLES.doList.map((line) => (
                    <li
                      key={line}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3 text-sm sm:text-base text-[#F1F5F9] leading-relaxed"
                    >
                      <Check size={17} className="text-[#F59E0B] shrink-0 mt-1" />
                      <span className="break-keep">{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="h-full rounded-2xl bg-[#13151C] border border-white/10 p-6 sm:p-8">
                <p className="text-xs font-bold text-[#9CA3AF] mb-5">이 서비스가 하지 않는 일</p>
                <ul className="divide-y divide-white/8">
                  {PRINCIPLES.dontList.map((line) => (
                    <li
                      key={line}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3 text-sm sm:text-base text-[#9CA3AF] leading-relaxed"
                    >
                      <X size={17} className="text-[#717784] shrink-0 mt-1" />
                      <span className="break-keep">{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>

          {/* 다미앤 08 스타일 하단 액션 캡슐 바 */}
          <Reveal delay={0.14} className="mt-12">
            <div className="rounded-2xl sm:rounded-full bg-[#161820] border border-white/12 p-4 sm:px-7 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/logo.jpg"
                  alt="가맹검증 로고"
                  className="w-10 h-10 rounded-full object-cover ring-1 ring-white/15 shrink-0"
                />
                <div>
                  <p className="font-bold text-white text-sm sm:text-base">
                    공정위 비교표는 무제한, 계약 검증은 3개 브랜드까지 무료
                  </p>
                  <p className="text-xs text-[#9CA3AF]">fc-check.shop · 카카오톡으로 3초 시작 · 본사 영업 전화 없음</p>
                </div>
              </div>
              <Link
                href="/session/new"
                className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 bg-[#F59E0B] text-[#0B0C10] px-6 py-3 rounded-xl sm:rounded-full font-bold text-sm hover:bg-[#FBBF24] transition-all active:scale-[0.98]"
              >
                지금 시작하기
                <ArrowRight size={16} />
              </Link>
            </div>
          </Reveal>
          {/* 인기 프랜차이즈 정보공개서 바로보기 + 자주 묻는 질문 (검색엔진 크롤링 & 사용자 안내) */}
          <div className="mt-14 pt-10 border-t border-white/10 space-y-8">
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#F59E0B] mb-2.5">인기 프랜차이즈 정보공개서</p>
              <div className="flex flex-wrap gap-2">
                {POPULAR_SEO_BRANDS.map((name) => (
                  <Link
                    key={name}
                    href={`/brand/${encodeURIComponent(name)}`}
                    className="px-3.5 py-2 rounded-xl bg-[#13151C] hover:bg-white/8 border border-white/12 hover:border-[#F59E0B]/40 text-xs sm:text-[13px] font-medium text-[#CBD5E1] hover:text-white transition-colors"
                  >
                    {name.replace(/\(.*\)/, '').trim()} 창업비용·매출
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HOME_FAQ_ITEMS.map((faq) => (
                <div
                  key={faq.q}
                  className="rounded-2xl bg-[#13151C] border border-white/12 p-5"
                >
                  <h3 className="text-sm sm:text-[15px] font-bold text-white mb-2 break-keep">{faq.q}</h3>
                  <p className="text-[13px] text-[#CBD5E1] leading-relaxed break-keep">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 푸터 */}
      <footer className="border-t border-white/10 bg-[#0B0C10] py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-white/15"
            />
            <span className="font-bold text-sm text-white">가맹검증</span>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            <div className="flex items-center gap-4 text-xs font-semibold text-[#9CA3AF]">
              <Link href="/pricing" className="hover:text-white transition-colors">
                이용 안내
              </Link>
              <Link href="/privacy" className="text-[#CBD5E1] hover:text-[#F59E0B] transition-colors">
                개인정보처리방침
              </Link>
              <Link href="/resources" className="hover:text-white transition-colors">
                계약 전 확인처
              </Link>
            </div>
            <p className="text-xs text-[#717784] leading-relaxed sm:text-right break-keep">
              가맹검증은 법률 자문 서비스가 아니며 입력된 정보 기준으로만 분석합니다.
              <br />
              실제 계약 체결 전 가맹거래사 또는 변호사의 검토를 권장합니다.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
