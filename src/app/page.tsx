import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  FileSearch,
  AlertTriangle,
  MessageSquareText,
  Check,
  X,
  FolderCheck,
  Calculator,
  FileCheck2,
} from 'lucide-react'
import { HeroEntrance, Reveal } from '@/components/ui/MotionPrimitives'

const PROCESS_CLUSTERS = [
  {
    icon: FolderCheck,
    title: '창업 조건과 상담 기록',
    summary: '내 자금 한계와 본사에서 들은 설명을 먼저 기준점으로 남깁니다.',
    items: [
      '자기자본, 대출 계획, 운영 방식 정리',
      '관심 브랜드, 상담일, 담당자 기록',
      '상담에서 구두로 들은 조건 입력',
    ],
  },
  {
    icon: Calculator,
    title: '비용과 수익, 계약조건 점검',
    summary: '구두 설명과 실제 수치 사이에 빠진 항목이 없는지 확인합니다.',
    items: [
      '가맹비, 인테리어, 초기 운영자금 점검',
      '평균 매출 산정 기준과 예상매출액 산정서 확인',
      '계약 기간, 해지 위약금, 영업지역, 실제 점주 의견 기록',
    ],
  },
  {
    icon: FileCheck2,
    title: '문서 업로드와 최종 리포트',
    summary: '서류와 답변을 대조해 본사에 다시 물어볼 질문까지 완성합니다.',
    items: [
      '정보공개서와 가맹계약서 PDF 업로드',
      '본사 설명 대비 불일치와 주의 조항 자동 탐지',
      '미확인 항목 요약 및 본사 재질문 리스트 생성',
    ],
  },
] as const

const GUARANTEES_DO = [
  '상담 내용과 정보공개서 수치의 차이를 객관적으로 표시합니다',
  '확인하지 못한 항목을 빠짐없이 목록으로 정리합니다',
  '본사에 서면으로 재확인할 질문 문장을 자동으로 작성합니다',
] as const

const GUARANTEES_DONT = [
  '특정 프랜차이즈 브랜드를 추천하거나 순위를 매기지 않습니다',
  '법률 자문이나 위법 여부 판단을 대신하지 않습니다',
  '본사 광고나 제휴 홍보 콘텐츠를 싣지 않습니다',
  '입력되지 않은 수치를 AI가 임의로 만들어내지 않습니다',
] as const

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] text-[#0F172A] dark:bg-[#0A0F1A] dark:text-[#F1F5F9]">
      {/* 단일 라인 고정 헤더 (64px) */}
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-[#0A0F1A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="max-w-6xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10"
            />
            <span className="font-bold text-[17px] tracking-tight text-[#0F1C2E] dark:text-white">
              가맹검증
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
            <Link href="#capabilities" className="hover:text-[#0F1C2E] dark:hover:text-white transition-colors">
              핵심 기능
            </Link>
            <Link href="#how-it-works" className="hover:text-[#0F1C2E] dark:hover:text-white transition-colors">
              진행 과정
            </Link>
            <Link href="/pricing" className="hover:text-[#0F1C2E] dark:hover:text-white transition-colors">
              요금제
            </Link>
            <Link href="/resources" className="hover:text-[#0F1C2E] dark:hover:text-white transition-colors">
              실사 자료실
            </Link>
          </nav>

          <Link
            href="/login"
            className="shrink-0 whitespace-nowrap text-sm font-semibold text-[#0F1C2E] dark:text-white bg-[#F1F4F8] dark:bg-[#182234] hover:bg-[#E2E8F0] dark:hover:bg-[#23314A] px-4 py-2 rounded-xl transition-all active:scale-[0.98]"
          >
            로그인
          </Link>
        </div>
      </header>

      {/* 비대칭 스플릿 히어로 */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-16 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <HeroEntrance delay={0}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#34D399]">
                프랜차이즈 계약 전 실사 체크업
              </p>
            </HeroEntrance>

            <HeroEntrance delay={0.06}>
              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-[#0F1C2E] dark:text-white tracking-tight leading-[1.14] break-keep">
                계약하기 전에,
                <br />
                <span className="text-[#059669] dark:text-[#34D399]">한 번만 더 확인하세요.</span>
              </h1>
            </HeroEntrance>

            <HeroEntrance delay={0.12}>
              <p className="text-base sm:text-lg text-[#475569] dark:text-[#94A3B8] leading-relaxed max-w-[44ch] break-keep">
                본사 상담 내용과 정보공개서 수치를 비교하고, 미확인 항목과 본사에 다시 물어볼 질문을 정리해 드립니다.
              </p>
            </HeroEntrance>

            <HeroEntrance delay={0.18}>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href="/session/new"
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap bg-[#0F1C2E] dark:bg-[#059669] text-white px-6 py-3.5 rounded-xl font-semibold text-base hover:bg-[#1A2C47] dark:hover:bg-[#047857] shadow-sm transition-all active:scale-[0.98]"
                >
                  가맹계약 검증 시작하기
                  <ArrowRight size={18} />
                </Link>
                <Link
                  href="#how-it-works"
                  className="inline-flex items-center justify-center whitespace-nowrap bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-[#0F1C2E] dark:text-[#E2E8F0] px-6 py-3.5 rounded-xl font-semibold text-base hover:bg-[#F1F4F8] dark:hover:bg-[#182234] transition-all active:scale-[0.98]"
                >
                  진행 과정 보기
                </Link>
              </div>
            </HeroEntrance>
          </div>

          <HeroEntrance delay={0.15} className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] shadow-[0_20px_50px_-24px_rgba(15,28,46,0.22)]">
              <Image
                src="/images/hero-dossier.jpg"
                alt="정보공개서 바인더와 가맹계약 검토 노트"
                width={1200}
                height={900}
                priority
                className="w-full h-auto object-cover aspect-[4/3]"
              />
            </div>
          </HeroEntrance>
        </div>
      </section>

      {/* 비대칭 벤토 핵심 기능 (3셀 구성) */}
      <section id="capabilities" className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0E1525] py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal className="max-w-xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1C2E] dark:text-white tracking-tight mb-3 break-keep">
              본사가 말한 것과 실제 서류를 나란히 놓고 봅니다
            </h2>
            <p className="text-[#475569] dark:text-[#94A3B8] text-base leading-relaxed break-keep">
              복잡한 가맹계약서와 정보공개서를 혼자 읽지 않아도 핵심 확인 포인트를 놓치지 않도록 설계했습니다.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 셀 1: 대형 비주얼 + 불일치 탐지 */}
            <Reveal delay={0.04} className="lg:col-span-7">
              <div className="h-full rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111827] overflow-hidden flex flex-col">
                <div className="relative w-full overflow-hidden border-b border-[#E2E8F0] dark:border-[#1E293B]">
                  <Image
                    src="/images/feature-review.jpg"
                    alt="정보공개서와 계약서를 대조 검토하는 책상"
                    width={1200}
                    height={900}
                    className="w-full h-56 sm:h-64 object-cover"
                  />
                </div>
                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                      <AlertTriangle size={20} />
                    </div>
                    <h3 className="text-xl font-bold text-[#0F1C2E] dark:text-white mb-2 break-keep">
                      구두 설명과 문서 수치의 불일치 자동 감지
                    </h3>
                    <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed break-keep">
                      상담에서 들은 로열티, 인테리어 비용, 예상 매출이 정보공개서나 계약서와 다르면 즉시 표시합니다. 단정적인 평가 대신 확인이 필요한 차이만 명확히 짚어드립니다.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* 셀 2: 틴티드 에메랄드-슬레이트 카드 */}
            <Reveal delay={0.1} className="lg:col-span-5">
              <div className="h-full rounded-2xl border border-[#A7F3D0] dark:border-emerald-900/60 bg-[#ECFDF5]/70 dark:bg-emerald-950/25 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#111827] text-[#059669] dark:text-[#34D399] shadow-xs flex items-center justify-center mb-5">
                    <FileSearch size={20} />
                  </div>
                  <h3 className="text-xl font-bold text-[#0F1C2E] dark:text-white mb-3 break-keep">
                    법률 용어 대신 한 문장씩 쉬운 질문
                  </h3>
                  <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed break-keep">
                    정보공개서를 처음 보는 예비 창업자도 질문에 하나씩 답하면서 무엇을 이미 확인했고, 무엇을 아직 못 들었는지 스스로 파악할 수 있습니다.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-[#A7F3D0]/80 dark:border-emerald-900/50 text-sm text-[#047857] dark:text-[#34D399] font-medium">
                  모르는 항목은 그대로 두고 넘어가면 미확인 목록에 자동 기록됩니다.
                </div>
              </div>
            </Reveal>

            {/* 셀 3: 전폭 가로형 카드 */}
            <Reveal delay={0.14} className="lg:col-span-12">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start gap-4 max-w-2xl">
                  <div className="w-11 h-11 rounded-xl bg-[#0F1C2E] dark:bg-[#1E293B] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquareText size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold text-[#0F1C2E] dark:text-white mb-2 break-keep">
                      본사 담당자에게 보낼 재확인 질문 자동 생성
                    </h3>
                    <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed break-keep">
                      미확인 항목과 서류 불일치 내역을 바탕으로, 상담 시 그대로 복사해 문자나 카카오톡으로 물어볼 수 있는 실전 질문지를 만들어 드립니다.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 rounded-xl bg-[#F7F8FA] dark:bg-[#182234] border border-[#E2E8F0] dark:border-[#293548] px-4 py-3 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] max-w-xs break-keep">
                  복사 버튼 한 번으로 본사 담당자에게 서면 확인을 요청할 수 있습니다.
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 3단계 그룹형 진행 과정 (기존 9개 항목을 3개 클러스터로 정리) */}
      <section id="how-it-works" className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal className="max-w-xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1C2E] dark:text-white tracking-tight mb-3 break-keep">
              어떻게 진행되나요
            </h2>
            <p className="text-[#475569] dark:text-[#94A3B8] text-base leading-relaxed break-keep">
              3분 빠른 진단으로 핵심 위험을 먼저 확인한 뒤, 필요한 카테고리만 골라 정밀하게 점검할 수 있습니다.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PROCESS_CLUSTERS.map((cluster, idx) => {
              const Icon = cluster.icon
              return (
                <Reveal key={cluster.title} delay={idx * 0.06}>
                  <div className="h-full rounded-2xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] p-6 sm:p-7 flex flex-col">
                    <div className="w-10 h-10 rounded-xl bg-[#F1F4F8] dark:bg-[#182234] text-[#0F1C2E] dark:text-[#34D399] flex items-center justify-center mb-5">
                      <Icon size={20} />
                    </div>
                    <h3 className="text-lg font-bold text-[#0F1C2E] dark:text-white mb-2 break-keep">
                      {cluster.title}
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed mb-5 break-keep">
                      {cluster.summary}
                    </p>
                    <ul className="mt-auto space-y-2.5 pt-4 border-t border-[#F1F4F8] dark:border-[#1E293B] text-sm text-[#334155] dark:text-[#CBD5E1]">
                      {cluster.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check size={15} className="text-[#059669] dark:text-[#34D399] shrink-0 mt-1" />
                          <span className="leading-snug break-keep">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      {/* 신뢰 원칙: 하는 일 vs 하지 않는 일 (2열 구분선 레이아웃) */}
      <section className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0E1525] py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal className="max-w-xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1C2E] dark:text-white tracking-tight mb-3 break-keep">
              가맹검증이 지키는 원칙
            </h2>
            <p className="text-[#475569] dark:text-[#94A3B8] text-base leading-relaxed break-keep">
              좋은 브랜드를 골라주는 홍보 사이트가 아니라, 계약 전 확인 누락을 막는 중립 체크 도구입니다.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
            <Reveal delay={0.04} className="pt-6 border-t-2 border-[#059669]">
              <h3 className="text-base font-bold text-[#0F1C2E] dark:text-white mb-5">
                이 서비스가 하는 일
              </h3>
              <ul className="space-y-4">
                {GUARANTEES_DO.map((line) => (
                  <li key={line} className="flex items-start gap-3 text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                    <Check size={18} className="text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
                    <span className="break-keep">{line}</span>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal delay={0.1} className="pt-6 border-t-2 border-[#CBD5E1] dark:border-[#334155]">
              <h3 className="text-base font-bold text-[#0F1C2E] dark:text-white mb-5">
                이 서비스가 하지 않는 일
              </h3>
              <ul className="space-y-4">
                {GUARANTEES_DONT.map((line) => (
                  <li key={line} className="flex items-start gap-3 text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    <X size={18} className="text-[#94A3B8] shrink-0 mt-0.5" />
                    <span className="break-keep">{line}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 테마 통일 마무리 CTA 섹션 */}
      <section className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal>
            <div className="rounded-2xl border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-8 sm:p-12 md:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-[0_16px_40px_-24px_rgba(15,28,46,0.16)]">
              <div className="max-w-xl">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F1C2E] dark:text-white tracking-tight mb-3 break-keep">
                  브랜드가 좋은지 판단하기 전에, 충분히 확인했는지부터 점검하세요.
                </h2>
                <p className="text-[#475569] dark:text-[#94A3B8] text-base leading-relaxed break-keep">
                  첫 번째 브랜드 기본 검증은 무료로 진행할 수 있습니다. 카카오톡 로그인으로 바로 시작하세요.
                </p>
              </div>
              <Link
                href="/session/new"
                className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 bg-[#0F1C2E] dark:bg-[#059669] text-white px-7 py-4 rounded-xl font-semibold text-base hover:bg-[#1A2C47] dark:hover:bg-[#047857] transition-all active:scale-[0.98]"
              >
                가맹계약 검증 시작하기
                <ArrowRight size={18} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 푸터 */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0A0F1A] py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10"
            />
            <span className="font-bold text-sm text-[#0F1C2E] dark:text-white">가맹검증</span>
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed sm:text-right break-keep">
            가맹검증은 법률 자문 서비스가 아니며 입력된 정보 기준으로만 분석합니다.
            <br />
            실제 계약 체결 전 가맹거래사 또는 변호사의 검토를 권장합니다.
          </p>
        </div>
      </footer>
    </div>
  )
}
