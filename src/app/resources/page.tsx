import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Landmark, Building2, FileCheck2, FileText } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'

export const metadata: Metadata = {
  title: '계약 직전 외부 공식 확인처 4곳 | 가맹검증',
  description:
    '상가 계약 전 반드시 확인해야 할 대법원 인터넷등기소, 정부24 건축물대장, 국세청 사업자 조회, 공정위 정보공개서 원문 링크를 모았습니다.',
  alternates: { canonical: '/resources' },
}

const RESOURCES = [
  {
    index: '01',
    title: '대법원 인터넷등기소',
    category: '상가 임대차 권리 확인',
    description: '상가 계약 전 건물주의 근저당권, 가압류, 소유권 관계를 등기부등본으로 직접 확인합니다.',
    url: 'http://www.iros.go.kr/',
    icon: Landmark,
  },
  {
    index: '02',
    title: '정부24 건축물대장 열람',
    category: '영업신고 용도·위반건축물 확인',
    description: '입점할 상가 호실이 일반음식점·휴게음식점 영업신고가 가능한 용도인지, 위반건축물 표기가 없는지 확인합니다.',
    url: 'https://www.gov.kr/portal/main/nologin',
    icon: Building2,
  },
  {
    index: '03',
    title: '국세청 홈택스 사업자상태 조회',
    category: '임대인·본사 휴폐업 확인',
    description: '가맹본부 및 임대인 사업자등록번호의 정상 영업 여부와 부가가치세 과세유형을 확인합니다.',
    url: 'https://teht.hometax.go.kr/websquare/websquare.html?w2xPath=/ui/ab/a/a/UTEABAAA13.xml',
    icon: FileCheck2,
  },
  {
    index: '04',
    title: '공정거래위원회 가맹사업정보제공시스템 (원문 PDF)',
    category: '보조 · 원문 PDF 열람 필요 시',
    description: '주요 수치·재무·법 위반 이력은 가맹검증에서 바로 조회됩니다. 필수품목 세부 단가나 영업지역 예외 문구 원문이 필요할 때만 이용하세요.',
    url: 'https://franchise.ftc.go.kr/mnu/00013/program/userRqst/list.do',
    icon: FileText,
  },
] as const

export default function ResourcesPage() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white">
      <DashboardHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9CA3AF] hover:text-white transition-colors mb-6 min-h-[40px]"
        >
          <ArrowLeft size={16} />
          대시보드로 돌아가기
        </Link>

        <div className="max-w-2xl mb-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-2.5">
            계약 직전 외부 확인처 <span className="text-[#F59E0B]">4곳</span>
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            브랜드 통계와 상권 밀집도는 가맹검증 안에서 바로 확인할 수 있습니다. 아래는 실제 점포 계약 직전에만 추가로 확인하는 공식 확인처입니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {RESOURCES.map((res) => {
            const Icon = res.icon
            return (
              <a
                key={res.title}
                href={res.url}
                target="_blank"
                rel="noreferrer noopener"
                className="group bg-[#13151C] border border-white/10 rounded-2xl p-6 hover:border-[#F59E0B]/50 transition-all flex flex-col justify-between gap-4 active:scale-[0.99]"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg font-black text-[#F59E0B] tabular-nums">{res.index}</span>
                      <span className="text-xs font-semibold text-[#9CA3AF]">{res.category}</span>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-white/5 text-[#F59E0B] flex items-center justify-center shrink-0">
                      <Icon size={18} />
                    </div>
                  </div>
                  <h2 className="font-bold text-white text-base leading-snug mb-2 group-hover:text-[#F59E0B] transition-colors break-keep">
                    {res.title}
                  </h2>
                  <p className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
                    {res.description}
                  </p>
                </div>

                <div className="flex items-center justify-end text-xs font-semibold text-[#9CA3AF] group-hover:text-[#F59E0B] pt-3 border-t border-white/8">
                  공식 사이트 열기
                  <ExternalLink size={13} className="ml-1.5" />
                </div>
              </a>
            )
          })}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
