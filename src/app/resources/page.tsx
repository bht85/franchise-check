import Link from 'next/link'
import { ArrowLeft, ExternalLink, Search, Building2, Landmark, Store } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'

const RESOURCES = [
  {
    index: '01',
    title: '공정거래위원회 가맹사업정보제공시스템',
    category: '정보공개서 조회',
    description: '본사 정보공개서 열람, 브랜드 가맹점 수 추이, 평균 매출, 법 위반 이력을 직접 확인할 수 있습니다.',
    url: 'https://franchise.ftc.go.kr/mnu/00013/program/userRqst/list.do',
    icon: Search,
  },
  {
    index: '02',
    title: '소상공인시장진흥공단 상권정보시스템',
    category: '상권 분석',
    description: '후보 입지의 유동 인구, 업종별 경쟁 점포 수, 추정 매출 데이터를 무료로 조회할 수 있습니다.',
    url: 'https://sg.sbiz.or.kr/',
    icon: Store,
  },
  {
    index: '03',
    title: '대법원 인터넷등기소',
    category: '임대차 권리 확인',
    description: '상가 임대차 계약 전 건물주의 근저당권, 압류, 소유권 관계를 등기부등본으로 확인합니다.',
    url: 'http://www.iros.go.kr/',
    icon: Landmark,
  },
  {
    index: '04',
    title: '정부24 건축물대장 열람',
    category: '인허가 용도 확인',
    description: '입점할 상가가 일반음식점 또는 휴게음식점으로 영업신고가 가능한 용도인지 사전에 확인합니다.',
    url: 'https://www.gov.kr/portal/main/nologin',
    icon: Building2,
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
            필수 실사 사이트 <span className="text-[#F59E0B]">4곳</span>
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed break-keep">
            본사 상담 자료에만 의존하지 말고, 국가 공식 기관의 공개 데이터로 핵심 수치를 직접 교차 검증해 보세요.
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
    </div>
  )
}
