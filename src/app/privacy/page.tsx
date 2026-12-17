import type { Metadata } from 'next'
import Link from 'next/link'
import { ShieldCheck, ArrowLeft } from 'lucide-react'
import SiteFooter from '@/components/layout/SiteFooter'
import { OPERATOR_INFO } from '@/lib/operator-info'

export const metadata: Metadata = {
  title: '개인정보처리방침 | 가맹검증',
  description: '가맹검증(fc-check.shop) 개인정보 수집·이용·보관 및 보호 원칙 안내',
  alternates: {
    canonical: '/privacy',
  },
}

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <header className="sticky top-0 z-30 h-16 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9CA3AF] hover:text-white transition-colors"
          >
            <ArrowLeft size={16} />
            홈으로
          </Link>
          <span className="text-sm font-bold text-white">개인정보처리방침</span>
          <div className="w-12" />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs font-bold text-[#F59E0B] mb-3">
            <ShieldCheck size={13} />
            PRIVACY POLICY
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight break-keep">
            가맹검증 개인정보처리방침
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-2 leading-relaxed break-keep">
            가맹검증(이하 &quot;서비스&quot;)은 『개인정보 보호법』 등 관련 법령을 준수하며, 예비 창업자의 검증 내역과 개인정보를 안전하게 보호합니다.
          </p>
        </div>

        <div className="bg-[#161820] border border-[#F59E0B]/30 rounded-2xl p-5 text-sm text-[#D1D5DB] leading-relaxed break-keep">
          <strong className="text-[#F59E0B] font-bold block mb-1">핵심 보호 원칙</strong>
          가맹검증은 이용자가 검토 중인 브랜드 정보나 연락처를 <strong>프랜차이즈 가맹본부 또는 본사 영업사원에게 절대 제공하거나 판매하지 않습니다.</strong> 외부 전문가(가맹거래사·정책자금·인테리어 비교견적) 연결은 이용자가 직접 신청하고 별도 동의한 항목에 한해서만 이루어집니다.
        </div>

        <div className="space-y-6 text-sm text-[#CBD5E1] leading-relaxed break-keep">
          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">1. 수집하는 개인정보 항목 및 방법</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#9CA3AF]">
              <li>
                <strong className="text-[#E2E8F0]">카카오 간편 로그인 시:</strong> 카카오 계정 식별자, 닉네임(또는 이름), 프로필 이미지, 이메일(제공 동의 시)
              </li>
              <li>
                <strong className="text-[#E2E8F0]">서비스 이용 과정(선택 입력):</strong> 창업 보유 자금, 대출 계획, 관심 업종, 희망 창업 지역, 예상 오픈 시기, 예상 매장 규모(평수), 점포 준비 상태, 브랜드별 체크리스트 답변 및 업로드 서류
              </li>
              <li>
                <strong className="text-[#E2E8F0]">브랜드 검증 후 추가 안내 직접 신청 시(선택):</strong> 성함(또는 닉네임), 휴대전화번호, 희망 지역, 예상 오픈 시기, 선호 안내 방식, 문의 메모
              </li>
            </ul>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">2. 개인정보의 수집 및 이용 목적</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#9CA3AF]">
              <li>본인 식별 및 계정별 브랜드 검증 내역·리포트 비공개 저장</li>
              <li>자본 조건에 맞춘 재무 부담도·미확인 위험 계산 및 서류 조항 추출</li>
              <li>이용자가 직접 요청한 분야(계약 검토, 정책자금 진단, 인테리어 비교견적, 매장 오픈 설비·세무 패키지)의 사전 상담 연결</li>
              <li>선택 수신 동의자에 한한 맞춤형 정책자금 공고 및 창업 비용 절감 정보 안내</li>
              <li>개인 식별이 불가능한 익명 통계(업종별 평균 괴리율, 인기 비교 브랜드 등) 산출</li>
            </ul>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">3. 개인정보의 제3자 제공</h2>
            <p className="text-[#9CA3AF]">
              서비스는 원칙적으로 이용자의 개인정보를 외부에 제공하지 않습니다. 다만 이용자가 브랜드 상세·상권·지원금·계산기·검증 리포트 등에서 추가로 도움이 필요하여 직접 상담·비교견적을 신청하고 <strong>사전 동의 체크박스에 직접 동의한 경우</strong>에 한하여 아래와 같이 적법하게 전달됩니다.
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[#9CA3AF] pt-1">
              <li>제공받는 자: 신청 분야별 제휴 파트너 (가맹거래·법무 전문가, 정책자금·창업대출 금융 파트너, 상업 인테리어 비교견적 파트너, POS·키오스크·통신(인터넷/CCTV)·개업 세무 파트너)</li>
              <li>제공 항목: 성함, 연락처, 창업 희망 지역, 예상 오픈 시기, 가용 예산 규모, 문의 메모, 관심 브랜드명</li>
              <li>제공 목적: 이용자가 요청한 분야의 무료 사전 상담, 한도 진단 및 비교견적 안내</li>
              <li>보유 및 이용기간: 상담 완료 후 1년 (이용자의 파기·철회 요청 시 지체 없이 파기)</li>
            </ul>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">4. 보유·이용 기간 및 파기</h2>
            <p className="text-[#9CA3AF]">
              회원 탈퇴 또는 삭제 요청 시 저장된 개인정보와 업로드 문서는 복구할 수 없는 방법으로 즉시 파기됩니다. 업로드된 계약서·정보공개서 파일은 암호화된 비공개 저장소에 격리 보관되며 AI 학습 데이터로 사용되지 않습니다.
            </p>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">5. 이용자의 권리와 동의 철회</h2>
            <p className="text-[#9CA3AF]">
              이용자는 언제든지 내 프로필 화면에서 창업 기본 정보를 수정하거나 선택형 혜택 수신 동의를 해제할 수 있으며, 선택 항목에 동의하지 않아도 모든 브랜드 검증 및 비교 기능을 제한 없이 무료로 이용할 수 있습니다.
            </p>
            <p className="text-xs text-[#717784] pt-2">시행일자: 2026년 12월 7일</p>
          </section>

          <section className="bg-[#13151C] border border-white/10 rounded-2xl p-6 space-y-2">
            <h2 className="text-base font-bold text-white">6. 개인정보 보호책임자(CPO) 및 권익침해 구제</h2>
            <p className="text-[#9CA3AF]">
              개인정보 열람·정정·삭제 요청 및 보호 관련 문의는 아래 개인정보 보호책임자에게 연락하시면 지체 없이 조치하겠습니다.
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[#9CA3AF] pt-1">
              <li>성명: <strong className="text-[#E2E8F0]">{OPERATOR_INFO.cpoName}</strong></li>
              <li>직책: {OPERATOR_INFO.cpoTitle}</li>
              <li>이메일: <strong className="text-[#F59E0B]">{OPERATOR_INFO.cpoEmail}</strong></li>
              <li>연락처: {OPERATOR_INFO.cpoPhone}</li>
            </ul>
            <p className="text-xs text-[#717784] pt-2">
              ※ 기타 개인정보 침해 신고·상담: 개인정보침해신고센터(privacy.kisa.or.kr / 국번없이 118), 대검찰청(1301), 경찰청(182)
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
