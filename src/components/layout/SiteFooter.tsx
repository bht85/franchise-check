import Link from 'next/link'
import { getPublishedOperatorInfo } from '@/lib/operator-info'

export default function SiteFooter() {
  const operator = getPublishedOperatorInfo()
  const primaryParts = [
    operator.companyName ? `운영자: ${operator.companyName}` : null,
    operator.representative ? `대표자: ${operator.representative}` : null,
    operator.businessRegNo ? `사업자등록번호: ${operator.businessRegNo}` : null,
  ].filter(Boolean)
  const secondaryParts = [
    operator.ecommerceRegNo ? `통신판매업신고: ${operator.ecommerceRegNo}` : null,
    operator.address ? `주소: ${operator.address}` : null,
    operator.contactEmail ? `이메일: ${operator.contactEmail}` : null,
    operator.contactPhone ? `연락처: ${operator.contactPhone}` : null,
  ].filter(Boolean)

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
            <span className="font-bold text-sm text-white">{operator.serviceName}</span>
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

        {/* 운영자 및 사업자 공개 정보 (실제 값 미입력 항목은 비노출 처리) */}
        <div className="pt-5 border-t border-white/8 flex flex-col lg:flex-row lg:items-end justify-between gap-4 text-[11px] sm:text-xs text-[#717784] leading-relaxed">
          <div className="space-y-1 break-keep">
            {primaryParts.length > 0 || secondaryParts.length > 0 ? (
              <>
                {primaryParts.length > 0 && (
                  <p className="text-[#9CA3AF]">{primaryParts.join(' · ')}</p>
                )}
                {secondaryParts.length > 0 && <p>{secondaryParts.join(' · ')}</p>}
              </>
            ) : (
              <p className="text-[#9CA3AF]">
                {operator.serviceName} (fc-check.shop) · 공정거래위원회 정보공개서 기반 프랜차이즈 계약 실사 플랫폼
              </p>
            )}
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
