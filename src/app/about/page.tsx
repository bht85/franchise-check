import type { Metadata } from 'next'
import Link from 'next/link'
import { Building2, ShieldCheck, FileSearch, Scale, ArrowRight } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import { OPERATOR_INFO } from '@/lib/operator-info'

export const metadata: Metadata = {
  title: '회사 · 서비스 소개 | 가맹검증',
  description:
    '가맹검증(fc-check.shop)은 예비 창업자가 계약 전 공정거래위원회 정보공개서 수치와 본사 구두 설명을 객관적으로 대조할 수 있도록 돕는 중립 실사 플랫폼입니다.',
  alternates: { canonical: '/about' },
}

export default function AboutPage() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <DashboardHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs font-bold text-[#F59E0B] mb-3">
            <Building2 size={13} />
            ABOUT US
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight break-keep">
            계약서에 서명하기 전, <span className="text-[#F59E0B]">숫자와 근거</span>부터 확인합니다
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] mt-3 leading-relaxed break-keep">
            가맹검증은 프랜차이즈 가맹본부로부터 광고나 알선 수수료를 받지 않는 중립적 창업 검증 플랫폼입니다. 공정거래위원회·소상공인시장진흥공단·중소벤처기업부 공공 데이터를 누구나 로그인 없이 조회할 수 있도록 연결하고, 계약 전 확인 누락을 막는 실사 체크리스트를 제공합니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 space-y-2">
            <Scale size={18} className="text-[#F59E0B]" />
            <h2 className="text-sm font-bold text-white">공공 데이터 기반 중립 비교</h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep">
              특정 브랜드를 추천하거나 순위를 매기지 않고, 공정위 정보공개서에 등록된 매출·폐점률·초기 투자비·재무 수치를 그대로 비교합니다.
            </p>
          </div>
          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 space-y-2">
            <ShieldCheck size={18} className="text-[#F59E0B]" />
            <h2 className="text-sm font-bold text-white">본사 영업 DB 비제공 원칙</h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep">
              예비 창업자가 입력한 연락처와 검토 브랜드 내역은 가맹본부나 본사 영업사원에게 절대 전달·판매하지 않습니다.
            </p>
          </div>
          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 space-y-2">
            <FileSearch size={18} className="text-[#F59E0B]" />
            <h2 className="text-sm font-bold text-white">서류·질문 중심 검증</h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep">
              상담 시 들은 구두 설명과 정보공개서·계약서 문구 사이의 차이를 짚어내어, 서면 재확인 질문 문장을 제공합니다.
            </p>
          </div>
        </div>

        <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">운영자 및 사업자 정보</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-3.5">
              <dt className="text-[#717784] text-xs mb-1">상호 / 운영자명</dt>
              <dd className="text-white font-semibold">{OPERATOR_INFO.companyName}</dd>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-3.5">
              <dt className="text-[#717784] text-xs mb-1">대표자명</dt>
              <dd className="text-white font-semibold">{OPERATOR_INFO.representative}</dd>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-3.5">
              <dt className="text-[#717784] text-xs mb-1">사업자등록번호</dt>
              <dd className="text-white font-semibold">{OPERATOR_INFO.businessRegNo}</dd>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-3.5">
              <dt className="text-[#717784] text-xs mb-1">통신판매업 신고번호</dt>
              <dd className="text-white font-semibold">{OPERATOR_INFO.ecommerceRegNo}</dd>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-3.5 sm:col-span-2">
              <dt className="text-[#717784] text-xs mb-1">사업장 소재지</dt>
              <dd className="text-white font-semibold">{OPERATOR_INFO.address}</dd>
            </div>
            <div className="bg-[#0B0C10] border border-white/8 rounded-xl p-3.5 sm:col-span-2">
              <dt className="text-[#717784] text-xs mb-1">공식 문의 이메일</dt>
              <dd className="text-[#F59E0B] font-semibold">{OPERATOR_INFO.contactEmail}</dd>
            </div>
          </dl>

          <div className="pt-2 flex flex-wrap gap-2.5">
            <Link
              href="/compare"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F59E0B] text-[#0B0C10] text-xs font-extrabold hover:bg-[#FBBF24] transition-colors"
            >
              공정위 브랜드 비교표 보기
              <ArrowRight size={14} />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/8 border border-white/12 text-xs font-bold text-white hover:border-[#F59E0B]/50 transition-colors"
            >
              운영팀에 문의하기
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
