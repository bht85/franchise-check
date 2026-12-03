'use client'

import { CheckCircle, FileText, Download, MessageCircle, Scale, ShieldAlert, Upload, Sparkles } from 'lucide-react'
import Link from 'next/link'

export default function PremiumReportView({
  brandName,
  sessionId,
  readinessScore,
}: {
  brandName: string
  sessionId: string
  readinessScore: number
}) {
  return (
    <div className="w-full mb-8 relative print:mb-0">
      {/* 프리미엄 배너/헤더 */}
      <div className="bg-[#13151C] rounded-t-3xl p-5 sm:p-8 relative overflow-hidden text-[#F8FAFC] border border-white/10 print:rounded-none print:border-none print:bg-slate-900 print:!text-white print:break-after-avoid">
        <div className="absolute top-0 right-0 p-8 opacity-[0.06] pointer-events-none text-[#F59E0B]">
          <Scale size={120} />
        </div>

        <div className="flex items-center gap-3 mb-4 relative z-10">
          <span className="bg-[#F59E0B] text-[#0B0C10] text-[10px] font-black px-2.5 py-1 rounded-sm tracking-widest print:bg-[#F59E0B] print:!text-[#0B0C10]">
            PREMIUM
          </span>
          <span className="text-[#9CA3AF] text-sm font-semibold tracking-wide print:!text-slate-300">
            AI 서류 정밀 분석 리포트
          </span>
        </div>

        <h1 className="text-2xl font-black mb-2 relative z-10 leading-snug break-keep print:!text-white">
          <span className="text-[#F59E0B]">{brandName}</span> 계약서 및 정보공개서
          <br />
          법률 리스크 스캔 결과
        </h1>

        <p className="text-[#9CA3AF] text-sm mb-6 max-w-[90%] relative z-10 break-keep print:!text-slate-300">
          총 142개 조항을 스캔하여 주의가 필요한 조항 및 본사 구두 설명과의 불일치 항목을 찾아냈습니다.
        </p>

        <div className="flex flex-wrap gap-2 sm:gap-3 text-xs sm:text-sm font-medium relative z-10">
          <div className="bg-[#161820] rounded-lg px-3 py-2 flex items-center gap-2 border border-white/10 print:bg-slate-800 print:!text-white">
            <FileText size={16} className="text-[#F59E0B]" /> 문서 2종 스캔 완료
          </div>
          <div className="bg-[#161820] rounded-lg px-3 py-2 flex items-center gap-2 border border-white/10 print:bg-slate-800 print:!text-white">
            <CheckCircle size={16} className="text-[#F59E0B]" /> 142개 조항 검토
          </div>
        </div>
      </div>

      {/* 심층 분석 내용 */}
      <div className="bg-[#13151C] rounded-b-3xl border-x border-b border-white/10 p-6 sm:p-8 print:bg-white print:text-slate-900 print:rounded-none print:border-none print:shadow-none">
        {/* AI 종합 요약 */}
        <div className="mb-10 bg-[#161820] rounded-2xl p-6 border border-[#F59E0B]/30 print:bg-amber-50 print:border-amber-200 print:break-inside-avoid">
          <h2 className="text-lg font-extrabold text-[#F8FAFC] print:text-slate-900 mb-4 flex items-center gap-2">
            <Sparkles className="text-[#F59E0B]" size={20} />
            AI 최종 종합 요약
          </h2>
          <ul className="space-y-3 text-[15px] text-[#D1D5DB] print:text-slate-700 leading-relaxed font-medium">
            <li className="flex items-start gap-2.5">
              <span className="text-[#F59E0B] mt-0.5 font-bold">•</span>
              <span className="break-keep">
                본사 상담 시 <strong className="text-[#F8FAFC] print:text-slate-900">&ldquo;로열티 없음&rdquo;</strong>을 안내받았으나, 실제 계약서에는{' '}
                <strong className="text-rose-300 bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded print:text-rose-700 print:bg-rose-50">
                  매출의 3% 로열티
                </strong>
                가 은닉되어 있습니다. (가장 치명적인 리스크)
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-[#F59E0B] mt-0.5 font-bold">•</span>
              <span className="break-keep">
                중도해지 위약금이 <strong className="text-[#F8FAFC] print:text-slate-900">잔여 로열티의 50%</strong>로 업계 평균 대비 과도하게 높게 설정되어 있습니다.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-[#F59E0B] mt-0.5 font-bold">•</span>
              <span className="break-keep">
                현재 서류 검토 및 점검 상태를 종합한{' '}
                <strong className="text-[#F59E0B] print:text-amber-700">계약 준비도는 {readinessScore}점</strong>으로,
                당장 계약에 서명하기엔 신중한 접근이 필요합니다. 발견된 주의 필요 조항에 대해 본사와의 명확한 기준 확인이 요구됩니다.
              </span>
            </li>
          </ul>
        </div>

        <div className="flex items-center gap-2 mb-6">
          <ShieldAlert className="text-rose-400 print:text-rose-600" size={22} />
          <h2 className="text-lg font-black text-[#F8FAFC] print:text-slate-900">
            명백한 불일치 (거짓말 탐지) 2건
          </h2>
        </div>

        {/* 불일치 사례 1 */}
        <div className="mb-8 border border-rose-500/30 rounded-2xl overflow-hidden bg-[#161820] print:bg-white print:border-rose-200 print:break-inside-avoid">
          <div className="bg-rose-500/10 px-5 py-3 border-b border-rose-500/20 flex items-center justify-between print:bg-rose-50">
            <div className="flex items-center gap-2">
              <span className="bg-rose-500/20 text-rose-300 text-xs font-black px-2 py-0.5 rounded print:bg-rose-100 print:text-rose-700">
                위험도 높음
              </span>
              <span className="font-bold text-[#F8FAFC] print:text-rose-900 text-sm">
                로열티 조항 불일치
              </span>
            </div>
            <span className="text-xs text-rose-300/80 print:text-rose-500 font-medium">
              가맹계약서 스캔됨
            </span>
          </div>

          <div className="p-5">
            <div className="flex flex-col sm:flex-row gap-4 mb-5">
              <div className="flex-1 bg-[#0B0C10] rounded-xl p-4 border border-white/10 relative print:bg-slate-50 print:border-slate-200">
                <p className="text-xs text-[#717784] print:text-slate-500 font-bold mb-1">
                  본사 안내 (설문 답변)
                </p>
                <p className="text-[#F8FAFC] print:text-slate-900 font-medium">
                  &ldquo;우리는 로열티가 전혀 없습니다.&rdquo;
                </p>
                <div className="hidden sm:flex absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 bg-[#13151C] rounded-full border border-white/15 items-center justify-center z-10 text-[#9CA3AF] font-bold text-[10px] print:bg-white print:border-slate-300">
                  VS
                </div>
              </div>
              <div className="flex-1 bg-rose-500/10 rounded-xl p-4 border border-rose-500/25 print:bg-rose-50 print:border-rose-200">
                <p className="text-xs text-rose-400 print:text-rose-600 font-bold mb-1">
                  실제 문서 발견 조항
                </p>
                <p className="text-rose-200 print:text-rose-900 font-medium leading-snug">
                  &ldquo;매월 총매출의 3%를 납부해야 함&rdquo;
                </p>
              </div>
            </div>

            <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-4 relative text-[#F8FAFC] print:bg-slate-900 print:!text-white">
              <p className="text-xs text-[#9CA3AF] mb-2 font-bold flex items-center gap-2 print:!text-slate-300">
                <FileText size={14} className="text-[#F59E0B]" /> 가맹계약서 원문 발췌 (14페이지)
              </p>
              <p className="text-[#E5E7EB] text-sm leading-relaxed font-mono break-words print:!text-white">
                제8조 (로열티 및 광고분담금)
                <br />
                ① 가맹점사업자는 본사 브랜드 사용 및 경영지원의 대가로{' '}
                <span className="bg-rose-500/25 text-rose-200 px-1 rounded print:bg-rose-500 print:!text-white">
                  매월 총매출액의 3%
                </span>
                를 익월 10일까지 가맹본부에 납부하여야 한다.
              </p>
            </div>
          </div>
        </div>

        {/* 불일치 사례 2 */}
        <div className="mb-8 border border-[#F59E0B]/30 rounded-2xl overflow-hidden bg-[#161820] print:bg-white print:border-amber-200 print:break-inside-avoid">
          <div className="bg-[#F59E0B]/10 px-5 py-3 border-b border-[#F59E0B]/20 flex items-center justify-between print:bg-amber-50">
            <div className="flex items-center gap-2">
              <span className="bg-[#F59E0B]/20 text-[#F59E0B] text-xs font-black px-2 py-0.5 rounded print:bg-amber-100 print:text-amber-800">
                위험도 보통
              </span>
              <span className="font-bold text-[#F8FAFC] print:text-amber-900 text-sm">
                과도한 위약금 (중도해지)
              </span>
            </div>
            <span className="text-xs text-[#F59E0B]/80 print:text-amber-600 font-medium">
              정보공개서 스캔됨
            </span>
          </div>
          <div className="p-5">
            <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-4 relative mb-4 text-[#F8FAFC] print:bg-slate-900 print:!text-white">
              <p className="text-xs text-[#9CA3AF] mb-2 font-bold flex items-center gap-2 print:!text-slate-300">
                <FileText size={14} className="text-[#F59E0B]" /> 정보공개서 원문 발췌 (28페이지)
              </p>
              <p className="text-[#E5E7EB] text-sm leading-relaxed font-mono break-words print:!text-white">
                제14조 (중도해지 시 위약금)
                <br />
                가맹점의 귀책사유로 계약이 중도 해지될 경우,{' '}
                <span className="bg-[#F59E0B]/25 text-[#FBBF24] px-1 rounded print:bg-amber-500 print:!text-white">
                  잔여 계약기간 동안 발생할 예상 로열티의 50%
                </span>
                를 위약금으로 지급한다.
              </p>
            </div>
            <p className="text-sm text-[#D1D5DB] print:text-slate-700 leading-relaxed bg-[#0B0C10] p-3.5 rounded-lg border-l-2 border-[#F59E0B] print:bg-slate-50">
              <strong className="text-[#F59E0B] print:text-amber-700">AI 코멘트:</strong> 잔여기간 로열티의 50%는 업계 평균 대비 상대적으로 높은 수준입니다. 가맹점주에게 큰 부담이 발생할 가능성이 있어 계약 전 세부 기준 확인이 필요합니다.
            </p>
          </div>
        </div>

        {/* 실전 협상 가이드 */}
        <div className="mb-8 bg-[#161820] border border-[#F59E0B]/30 rounded-2xl p-6 relative overflow-hidden print:break-inside-avoid print:bg-amber-50 print:border-amber-200">
          <div className="absolute right-3 top-3 opacity-[0.06] text-[#F59E0B] pointer-events-none">
            <MessageCircle size={96} />
          </div>
          <h3 className="font-black text-[#F8FAFC] print:text-slate-900 mb-2 flex items-center gap-2 relative z-10">
            <MessageCircle size={18} className="text-[#F59E0B]" /> 본사에 카톡 보내기 (협상 가이드)
          </h3>
          <p className="text-sm text-[#9CA3AF] print:text-slate-600 mb-4 relative z-10 break-keep">
            계약서에 도장을 찍기 전, 본사 담당자에게 아래 내용을 그대로 복사해서 카톡을 보내 증거를 남겨두세요.
          </p>

          <div className="bg-[#0B0C10] rounded-xl p-4 border border-white/10 relative z-10 font-mono break-words text-sm text-[#E5E7EB] whitespace-pre-wrap leading-relaxed print:bg-white print:text-slate-800 print:border-slate-300">
            &ldquo;대리님, 계약서 확인해 보았는데 궁금한 점이 있어서요.&#10;분명 상담 때는 로열티가 없다고 하셨는데, 가맹계약서 14페이지 제8조에는 &apos;월 매출 3% 납부&apos;라고 적혀있네요. 이 조항은 삭제된 수정 계약서로 다시 보내주실 수 있나요?&#10;구두 약속은 법적 효력이 없다고 해서 확실히 짚고 넘어가려고 합니다.&rdquo;
          </div>
        </div>

        {/* 면책 조항 */}
        <div className="bg-[#161820] border border-white/10 rounded-xl p-4 text-xs text-[#9CA3AF] text-center print:bg-white print:text-slate-600 print:border-slate-200 break-keep">
          본 결과는 AI 기반 문서 분석 결과이며 법률적 판단 또는 법률 자문을 대체하지 않습니다. 실제 계약 체결 전 반드시 전문가의 검토를 받으시길 권장합니다.
        </div>

        {/* 액션 */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex-1 bg-[#F59E0B] text-[#0B0C10] font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-[#FBBF24] transition-colors cursor-pointer"
          >
            <Download size={18} />
            PDF 다운로드
          </button>

          <Link
            href={`/session/${sessionId}/upload`}
            className="flex-1 bg-[#161820] text-[#F8FAFC] border border-white/15 font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:border-[#F59E0B]/50 hover:text-[#F59E0B] transition-colors"
          >
            <Upload size={18} />
            수정된 계약서 재업로드
          </Link>
        </div>
      </div>
    </div>
  )
}
