import Link from 'next/link'
import { OPERATOR_INFO } from '@/lib/operator-info'

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0B0C10] py-10 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-7 h-7 rounded-lg object-cover ring-1 ring-white/15"
            />
            <span className="font-bold text-sm text-white">{OPERATOR_INFO.serviceName}</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#9CA3AF]">
            <Link href="/about" className="hover:text-white transition-colors">
              회사 소개
            </Link>
            <Link href="/contact" className="hover:text-white transition-colors">
              문의하기
            </Link>
            <Link href="/pricing" className="hover:text-white transition-colors">
              이용 안내
            </Link>
            <Link href="/resources" className="hover:text-white transition-colors">
              계약 전 확인처
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              이용약관
            </Link>
            <Link href="/privacy" className="text-[#CBD5E1] hover:text-[#F59E0B] transition-colors">
              개인정보처리방침
            </Link>
          </nav>
        </div>

        {/* 운영자 및 사업자 공개 정보 (플레이스홀더 포함) */}
        <div className="pt-5 border-t border-white/8 flex flex-col lg:flex-row lg:items-end justify-between gap-4 text-[11px] sm:text-xs text-[#717784] leading-relaxed">
          <div className="space-y-1 break-keep">
            <p className="text-[#9CA3AF]">
              운영자: <span className="text-[#CBD5E1]">{OPERATOR_INFO.companyName}</span> · 대표자:{' '}
              {OPERATOR_INFO.representative} · 사업자등록번호:{' '}
              <span className="text-[#CBD5E1]">{OPERATOR_INFO.businessRegNo}</span>
            </p>
            <p>
              통신판매업신고: {OPERATOR_INFO.ecommerceRegNo} · 주소: {OPERATOR_INFO.address} · 이메일:{' '}
              <span className="text-[#CBD5E1]">{OPERATOR_INFO.contactEmail}</span>
            </p>
          </div>

          <p className="lg:text-right break-keep shrink-0">
            가맹검증은 법률 자문 서비스가 아니며 공정거래위원회 정보공개서 및 입력 정보 기준으로만 분석합니다.
            <br />
            실제 가맹계약 체결 전 가맹거래사 또는 변호사의 검토를 권장합니다.
          </p>
        </div>
      </div>
    </footer>
  )
}
