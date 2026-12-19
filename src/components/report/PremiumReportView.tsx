'use client'

import { useState } from 'react'
import {
  CheckCircle,
  FileText,
  Download,
  MessageCircle,
  Scale,
  ShieldAlert,
  Upload,
  Sparkles,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react'
import Link from 'next/link'
import type { ReportData, DocumentExtraction, DocumentType, RiskFlag } from '@/types'
import { DOCUMENT_TYPE_LABELS } from '@/types'
import { FIELD_LABELS_KO, type ExtractionField } from '@/lib/document-parser/extractor'
import { getPublishedPromoEndDate } from '@/lib/operator-info'

interface PremiumReportViewProps {
  brandName: string
  sessionId: string
  readinessScore: number
  reportData: ReportData
}

export default function PremiumReportView({
  brandName,
  sessionId,
  readinessScore,
  reportData,
}: PremiumReportViewProps) {
  const [copiedScript, setCopiedScript] = useState(false)

  const uploadedDocs = reportData.uploaded_documents ?? []
  const docExtractionsMap = reportData.document_extractions ?? {}
  const allExtractions: Array<{ docType: string; item: DocumentExtraction }> = Object.entries(
    docExtractionsMap
  ).flatMap(([docType, list]) =>
    (list ?? [])
      .filter((e) => e.confidence !== 'not_found' && e.extracted_value)
      .map((item) => ({ docType, item }))
  )

  const rawFlags = (reportData.flags ?? [
    ...(reportData.discrepancies ?? []),
    ...(reportData.top_issues ?? []),
  ]) as RiskFlag[]

  const docRelatedFlags = rawFlags.filter(
    (f) =>
      f.flag_type === 'discrepancy' ||
      f.flag_type === 'contract_risk' ||
      (f.related_doc_fields && f.related_doc_fields.length > 0)
  )

  const negotiationMessage =
    reportData.negotiation_message ??
    `담당자님, ${brandName} 계약 서류를 검토하다가 초기 비용 세부 내역과 로열티·중도해지 위약금 산정 기준을 서면(특약)으로 한 번 더 확인받고 싶어 연락드립니다.`

  const handleCopyScript = () => {
    navigator.clipboard.writeText(negotiationMessage)
    setCopiedScript(true)
    setTimeout(() => setCopiedScript(false), 2000)
  }

  // 프리미엄 결제 후 아직 문서를 올리지 않은 상태
  if (uploadedDocs.length === 0 && allExtractions.length === 0) {
    return (
      <div className="w-full mb-8 bg-[#13151C] border border-[#F59E0B]/35 rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-3">
          <span className="bg-[#F59E0B] text-[#0B0C10] text-[10px] font-black px-2.5 py-1 rounded-sm tracking-widest">
            PREMIUM ACTIVE
          </span>
          <span className="text-xs font-semibold text-[#9CA3AF]">AI 서류 정밀 스캔 대기 중</span>
        </div>
        <h2 className="text-xl font-extrabold text-[#F8FAFC] mb-2 break-keep">
          업로드된 계약서·정보공개서가 아직 없습니다
        </h2>
        <p className="text-sm text-[#9CA3AF] leading-relaxed mb-6 break-keep">
          본사로부터 받은 정보공개서, 가맹계약서, 예상매출액 산정서, 인테리어 견적서(PDF 또는 촬영 사진)를 업로드하면 구두 설명과의 불일치 조항 및 원문 발췌 리포트가 즉시 생성됩니다.
        </p>
        <Link
          href={`/session/${sessionId}/upload`}
          className="inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0C10] font-bold px-5 py-3.5 rounded-xl text-sm transition-colors"
        >
          <Upload size={17} />
          서류 업로드하고 AI 스캔 시작하기
        </Link>
      </div>
    )
  }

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
            AI 서류 정밀 교차 분석 리포트
          </span>
        </div>

        <h1 className="text-2xl font-black mb-2 relative z-10 leading-snug break-keep print:!text-white">
          <span className="text-[#F59E0B]">{brandName}</span> 업로드 서류 및 구두 설명
          <br />
          실데이터 대조 결과
        </h1>

        <p className="text-[#9CA3AF] text-sm mb-6 max-w-[92%] relative z-10 break-keep print:!text-slate-300">
          업로드하신 서류 {uploadedDocs.length}종에서 총 {allExtractions.length}개의 핵심 계약·비용 지표를 추출하여 설문 답변과 교차 대조했습니다.
        </p>

        <div className="flex flex-wrap gap-2 sm:gap-3 text-xs sm:text-sm font-medium relative z-10">
          <div className="bg-[#161820] rounded-lg px-3 py-2 flex items-center gap-2 border border-white/10 tabular-nums print:bg-slate-800 print:!text-white">
            <FileText size={16} className="text-[#F59E0B]" /> 서류 {uploadedDocs.length}종 스캔 완료
          </div>
          <div className="bg-[#161820] rounded-lg px-3 py-2 flex items-center gap-2 border border-white/10 tabular-nums print:bg-slate-800 print:!text-white">
            <CheckCircle size={16} className="text-[#F59E0B]" /> {allExtractions.length}개 조항·수치 추출
          </div>
          <div className="bg-[#161820] rounded-lg px-3 py-2 flex items-center gap-2 border border-white/10 tabular-nums print:hidden">
            기간 한정 무료 <strong className="text-[#F59E0B]">AI 대조 활성</strong>
            {getPublishedPromoEndDate() ? ` (${getPublishedPromoEndDate()})` : ''}
          </div>
        </div>
      </div>

      {/* 심층 분석 본문 */}
      <div className="bg-[#13151C] rounded-b-3xl border-x border-b border-white/10 p-6 sm:p-8 print:bg-white print:text-slate-900 print:rounded-none print:border-none print:shadow-none">
        {/* AI 최종 종합 요약 */}
        <div className="mb-8 bg-[#161820] rounded-2xl p-6 border border-[#F59E0B]/30 print:bg-amber-50 print:border-amber-200 print:break-inside-avoid">
          <h2 className="text-lg font-extrabold text-[#F8FAFC] print:text-slate-900 mb-3.5 flex items-center gap-2">
            <Sparkles className="text-[#F59E0B]" size={20} />
            AI 서류 교차 검증 요약
          </h2>
          <ul className="space-y-2.5 text-sm sm:text-[15px] text-[#D1D5DB] print:text-slate-700 leading-relaxed font-medium">
            <li className="flex items-start gap-2.5">
              <span className="text-[#F59E0B] mt-0.5 font-bold">•</span>
              <span className="break-keep">
                스캔 서류:{' '}
                <strong className="text-[#F8FAFC] print:text-slate-900">
                  {uploadedDocs
                    .map(
                      (d) =>
                        `${DOCUMENT_TYPE_LABELS[d.doc_type] ?? d.doc_type}(${d.extraction_count}건)`
                    )
                    .join(', ')}
                </strong>
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-[#F59E0B] mt-0.5 font-bold">•</span>
              <span className="break-keep">
                구두 설명 불일치 및 주의 계약 조항이{' '}
                <strong
                  className={
                    docRelatedFlags.length > 0
                      ? 'text-rose-300 bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded print:text-rose-700 print:bg-rose-50'
                      : 'text-[#F59E0B]'
                  }
                >
                  총 {docRelatedFlags.length}건
                </strong>{' '}
                감지되었습니다.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-[#F59E0B] mt-0.5 font-bold">•</span>
              <span className="break-keep">
                현재 서류 및 설문을 합산한{' '}
                <strong className="text-[#F59E0B] print:text-amber-700">
                  계약 준비도는 {readinessScore}점
                </strong>
                입니다. 서명 전 아래 원문 발췌 조항과 협상 메시지를 활용해 특약을 서면으로 확보하세요.
              </span>
            </li>
          </ul>
        </div>

        {/* 탐지된 불일치 및 계약 리스크 조항 */}
        {docRelatedFlags.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldAlert className="text-rose-400 print:text-rose-600" size={20} />
              <h2 className="text-base sm:text-lg font-black text-[#F8FAFC] print:text-slate-900">
                중점 점검 조항 및 불일치 ({docRelatedFlags.length}건)
              </h2>
            </div>

            <div className="space-y-4">
              {docRelatedFlags.map((flag, idx) => {
                const isCritical = flag.severity === 'critical'
                const matchedExtraction = allExtractions.find(({ item }) =>
                  flag.related_doc_fields?.includes(item.field_key)
                )?.item

                return (
                  <div
                    key={idx}
                    className={`border rounded-2xl overflow-hidden bg-[#161820] print:bg-white print:break-inside-avoid ${
                      isCritical
                        ? 'border-rose-500/30 print:border-rose-200'
                        : 'border-[#F59E0B]/30 print:border-amber-200'
                    }`}
                  >
                    <div
                      className={`px-5 py-3 border-b flex items-center justify-between gap-2 ${
                        isCritical
                          ? 'bg-rose-500/10 border-rose-500/20 print:bg-rose-50'
                          : 'bg-[#F59E0B]/10 border-[#F59E0B]/20 print:bg-amber-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[11px] font-black px-2 py-0.5 rounded shrink-0 ${
                            isCritical
                              ? 'bg-rose-500/20 text-rose-300 print:bg-rose-100 print:text-rose-700'
                              : 'bg-[#F59E0B]/20 text-[#F59E0B] print:bg-amber-100 print:text-amber-800'
                          }`}
                        >
                          {isCritical ? '중요 확인' : '주의 조항'}
                        </span>
                        <span className="font-bold text-[#F8FAFC] print:text-slate-900 text-sm truncate">
                          {flag.title}
                        </span>
                      </div>
                      {matchedExtraction?.source_page && (
                        <span className="text-xs text-[#9CA3AF] print:text-slate-500 shrink-0 tabular-nums">
                          {matchedExtraction.source_page}p
                        </span>
                      )}
                    </div>

                    <div className="p-5 space-y-3">
                      <p className="text-sm text-[#D1D5DB] print:text-slate-700 leading-relaxed break-keep">
                        {flag.description}
                      </p>

                      {matchedExtraction?.source_text && (
                        <div className="bg-[#0B0C10] border border-white/10 rounded-xl p-4 text-[#F8FAFC] print:bg-slate-900 print:!text-white">
                          <p className="text-xs text-[#9CA3AF] mb-1.5 font-bold flex items-center gap-1.5 print:!text-slate-300">
                            <FileText size={13} className="text-[#F59E0B]" />
                            서류 원문 발췌
                            {matchedExtraction.source_page
                              ? ` (${matchedExtraction.source_page}페이지)`
                              : ''}
                          </p>
                          <p className="text-xs sm:text-sm text-[#E5E7EB] leading-relaxed font-mono break-words print:!text-white">
                            {matchedExtraction.source_text}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* 업로드 문서 추출 데이터 전체 요약 표 */}
        {allExtractions.length > 0 && (
          <div className="mb-8 print:break-inside-avoid">
            <h3 className="text-base font-extrabold text-[#F8FAFC] print:text-slate-900 mb-3 flex items-center gap-2">
              <FileText size={17} className="text-[#F59E0B]" />
              서류에서 추출된 핵심 수치·조항 ({allExtractions.length}건)
            </h3>
            <div className="bg-[#161820] print:bg-white border border-white/10 print:border-slate-200 rounded-2xl divide-y divide-white/8 print:divide-slate-200 overflow-hidden">
              {allExtractions.map(({ docType, item }, i) => {
                const label =
                  FIELD_LABELS_KO[item.field_key as ExtractionField] ?? item.field_key
                const docLabel =
                  DOCUMENT_TYPE_LABELS[docType as DocumentType] ?? docType
                return (
                  <div key={`${docType}-${item.field_key}-${i}`} className="p-4 sm:px-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#F59E0B] print:text-amber-700">
                          {label}
                        </span>
                        <span className="text-[11px] text-[#717784] print:text-slate-500">
                          {docLabel}
                          {item.source_page ? ` · ${item.source_page}p` : ''}
                        </span>
                      </div>
                      {item.confidence === 'uncertain' && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#9CA3AF]">
                          <AlertTriangle size={11} className="text-[#F59E0B]" />
                          원문 재확인 권장
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#F8FAFC] print:text-slate-900 break-keep">
                      {item.extracted_value}
                    </p>
                    {item.source_text && (
                      <p className="text-xs text-[#9CA3AF] print:text-slate-500 mt-1 leading-relaxed break-keep">
                        근거: &ldquo;{item.source_text}&rdquo;
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* 실전 협상 가이드 (실데이터 기반 자동 생성 + 원클릭 복사) */}
        <div className="mb-8 bg-[#161820] border border-[#F59E0B]/30 rounded-2xl p-6 relative overflow-hidden print:break-inside-avoid print:bg-amber-50 print:border-amber-200">
          <div className="absolute right-3 top-3 opacity-[0.06] text-[#F59E0B] pointer-events-none">
            <MessageCircle size={96} />
          </div>
          <div className="flex items-center justify-between gap-3 mb-2 relative z-10">
            <h3 className="font-black text-[#F8FAFC] print:text-slate-900 flex items-center gap-2">
              <MessageCircle size={18} className="text-[#F59E0B]" /> 본사에 카톡/이메일 보내기 (맞춤 초안)
            </h3>
            <button
              type="button"
              onClick={handleCopyScript}
              className="print:hidden inline-flex items-center gap-1.5 text-xs font-bold bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] px-3 py-1.5 rounded-full transition-colors cursor-pointer shrink-0"
            >
              {copiedScript ? <Check size={13} /> : <Copy size={13} />}
              {copiedScript ? '초안 복사됨' : '문구 복사'}
            </button>
          </div>
          <p className="text-sm text-[#9CA3AF] print:text-slate-600 mb-4 relative z-10 break-keep">
            계약서 서명 전, 아래 문구를 복사해 담당자에게 보내 서면 답변(증거)을 남겨두세요.
          </p>

          <div className="bg-[#0B0C10] rounded-xl p-4 border border-white/10 relative z-10 font-mono break-words text-xs sm:text-sm text-[#E5E7EB] whitespace-pre-wrap leading-relaxed print:bg-white print:text-slate-800 print:border-slate-300">
            {negotiationMessage}
          </div>
        </div>

        {/* 면책 조항 */}
        <div className="bg-[#161820] border border-white/10 rounded-xl p-4 text-xs text-[#9CA3AF] text-center print:bg-white print:text-slate-600 print:border-slate-200 break-keep">
          본 결과는 업로드된 서류 및 사용자 입력 기반의 AI 참고 분석 자료이며 법률 자문을 대체하지 않습니다. 실제 계약 체결 전 가맹거래사 또는 변호사의 검토를 권장합니다.
        </div>

        {/* 액션 */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex-1 bg-[#F59E0B] text-[#0B0C10] font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-[#FBBF24] transition-colors cursor-pointer"
          >
            <Download size={18} />
            PDF 인쇄 / 저장
          </button>

          <Link
            href={`/session/${sessionId}/upload`}
            className="flex-1 bg-[#161820] text-[#F8FAFC] border border-white/15 font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:border-[#F59E0B]/50 hover:text-[#F59E0B] transition-colors"
          >
            <Upload size={18} />
            수정 계약서·추가 서류 업로드 · AI 스캔
          </Link>
        </div>
      </div>
    </div>
  )
}
