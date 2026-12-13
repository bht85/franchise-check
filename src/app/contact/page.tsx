import type { Metadata } from 'next'
import Link from 'next/link'
import { Mail, Phone, Clock, MapPin, ShieldCheck } from 'lucide-react'
import DashboardHeader from '@/components/layout/DashboardHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import { OPERATOR_INFO } from '@/lib/operator-info'

export const metadata: Metadata = {
  title: '문의하기 · 고객센터 | 가맹검증',
  description:
    '가맹검증 서비스 이용 문의, 결제·환불, 공정위 브랜드 정보 수정 요청 및 제휴 안내 연락처입니다.',
  alternates: { canonical: '/contact' },
}

export default function ContactPage() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <DashboardHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs font-bold text-[#F59E0B] mb-3">
            <Mail size={13} />
            CONTACT
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight break-keep">
            서비스 문의 · 데이터 정정 요청
          </h1>
          <p className="text-sm sm:text-base text-[#9CA3AF] mt-2.5 leading-relaxed break-keep">
            결제·환불 문의, 공정거래위원회 정보공개서 최신 반영 확인, 오류 제보 및 개인정보 관련 요청은 아래 공식 채널로 접수해 주세요.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-[#13151C] border border-[#F59E0B]/30 rounded-2xl p-5 space-y-2">
            <p className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
              <Mail size={14} />
              이메일 문의 (일반 · 환불 · 제휴)
            </p>
            <p className="text-lg font-extrabold text-white break-all">{OPERATOR_INFO.contactEmail}</p>
            <p className="text-xs text-[#9CA3AF]">영업일 기준 1~2일 이내 회신드립니다.</p>
          </div>

          <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 space-y-2">
            <p className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5">
              <Phone size={14} className="text-[#F59E0B]" />
              고객센터 연락처
            </p>
            <p className="text-lg font-extrabold text-white tabular-nums">{OPERATOR_INFO.contactPhone}</p>
            <p className="text-xs text-[#9CA3AF] flex items-center gap-1">
              <Clock size={12} />
              {OPERATOR_INFO.supportHours}
            </p>
          </div>
        </div>

        <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-3 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed break-keep">
          <h2 className="text-base font-bold text-white flex items-center gap-1.5">
            <ShieldCheck size={16} className="text-[#F59E0B]" />
            개인정보 및 데이터 정정 안내
          </h2>
          <p>
            공정거래위원회 공공 Open API 데이터의 갱신 시차로 인한 가맹본부 최신 공시 변경사항 확인이 필요한 경우,{' '}
            <strong className="text-white">브랜드명·사업자번호·정보공개서 기준연도</strong>를 함께 적어 이메일로 보내주시면 확인 후 반영합니다.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
            <MapPin size={13} className="text-[#F59E0B] shrink-0" />
            사업장 주소: {OPERATOR_INFO.address} · 개인정보 보호책임자: {OPERATOR_INFO.cpoName} ({OPERATOR_INFO.cpoEmail})
          </p>
          <div className="pt-2 flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/terms" className="text-[#F59E0B] hover:underline">
              이용약관 보기 →
            </Link>
            <Link href="/privacy" className="text-[#F59E0B] hover:underline">
              개인정보처리방침 보기 →
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
