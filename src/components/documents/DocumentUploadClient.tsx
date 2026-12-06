'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Upload, CheckCircle2, Loader2, Info, ShieldCheck, ArrowLeft, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DocumentType } from '@/types'

interface UploadedDoc {
  documentId: string
  docType: DocumentType
  filename: string
  status: 'uploaded' | 'analyzing' | 'done' | 'error'
  extractionCount?: number
  errorMessage?: string
}

interface Props {
  sessionId: string
  remainingCount?: number
  expiryDate?: string
  initialUploads?: UploadedDoc[]
}

const DOC_TYPES: { type: DocumentType; label: string; desc: string; important: boolean }[] = [
  { type: 'disclosure_doc', label: '정보공개서', desc: '가장 중요한 기본 실사 문서입니다.', important: true },
  { type: 'contract', label: '가맹계약서', desc: '위약금, 로열티, 갱신 조건을 확인합니다.', important: true },
  { type: 'sales_estimate', label: '예상매출액 산정서', desc: '매출 추정 근거를 대조합니다.', important: true },
  { type: 'quote', label: '인테리어 견적서', desc: '초기 비용 불일치를 탐지합니다.', important: false },
  { type: 'hq_material', label: '본사 제공 자료', desc: '기타 상담 자료나 제안서', important: false },
]

export default function DocumentUploadClient({
  sessionId,
  remainingCount = 5,
  expiryDate = '결제일로부터 7일',
  initialUploads = [],
}: Props) {
  const router = useRouter()
  const [uploads, setUploads] = useState<UploadedDoc[]>(initialUploads)
  const [isCalculating, setIsCalculating] = useState(false)

  const handleFileSelect = async (docType: DocumentType, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('session_id', sessionId)
    formData.append('doc_type', docType)

    const tempId = `temp-${Date.now()}`
    setUploads((prev) => [
      ...prev.filter((u) => u.docType !== docType),
      { documentId: tempId, docType, filename: file.name, status: 'uploaded' },
    ])

    try {
      const uploadRes = await fetch('/api/documents', {
        method: 'POST',
        body: formData,
      })
      const uploadData = await uploadRes.json()
      if (!uploadRes.ok) throw new Error(uploadData.error)

      const documentId = uploadData.document.id as string

      setUploads((prev) =>
        prev.map((u) =>
          u.documentId === tempId ? { ...u, documentId, status: 'analyzing' } : u
        )
      )

      const analyzeRes = await fetch('/api/documents/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_id: documentId }),
      })
      const analyzeData = await analyzeRes.json()

      setUploads((prev) =>
        prev.map((u) =>
          u.documentId === documentId
            ? {
                ...u,
                status: analyzeRes.ok ? 'done' : 'error',
                extractionCount: analyzeData.extraction_count,
                errorMessage: analyzeRes.ok ? undefined : analyzeData.error,
              }
            : u
        )
      )
    } catch (err) {
      setUploads((prev) =>
        prev.map((u) =>
          u.documentId === tempId
            ? {
                ...u,
                status: 'error',
                errorMessage: err instanceof Error ? err.message : '업로드 실패',
              }
            : u
        )
      )
    }
  }

  const handleCalculate = async () => {
    setIsCalculating(true)
    try {
      const res = await fetch('/api/risk/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId }),
      })
      if (!res.ok) throw new Error('분석 실패')
      router.push(`/session/${sessionId}/report`)
    } catch {
      alert('분석 중 오류가 발생했습니다.')
      setIsCalculating(false)
    }
  }

  const isBusy = isCalculating || uploads.some((u) => u.status === 'analyzing' || u.status === 'uploaded')

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC]">
      <header className="sticky top-0 z-30 h-16 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-2xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link
            href={`/session/${sessionId}`}
            className="text-sm font-medium text-[#9CA3AF] hover:text-[#F8FAFC] inline-flex items-center gap-1.5 min-h-[40px] -ml-1 transition-colors"
          >
            <ArrowLeft size={16} />
            돌아가기
          </Link>
          <span className="font-bold text-sm text-[#F8FAFC]">문서 업로드</span>
          <span className="text-xs font-bold bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B] px-2.5 py-1 rounded-full tabular-nums">
            갱신 {remainingCount}/5
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 pb-28">
        <div className="mb-7">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-sm font-black tracking-wider text-[#F59E0B] tabular-nums">
              DOCUMENT SCAN
            </span>
            <span className="text-xs text-[#717784]">계약 서류 교차 대조</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F8FAFC] tracking-tight mb-2 break-keep">
            서류 업로드 및 <span className="text-[#F59E0B]">AI 정밀 스캔</span>
          </h1>
          <p className="text-sm text-[#9CA3AF] leading-relaxed break-keep">
            본사로부터 받은 문서를 업로드하면, 설문만으로 파악하기 어려운 주의 조항과 숨은 비용을 자동으로 대조합니다.
          </p>
        </div>

        {/* 보안 신뢰 배너 */}
        <div className="mb-5 bg-[#13151C] border border-[#F59E0B]/25 rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck className="text-[#F59E0B] shrink-0 mt-0.5" size={18} />
          <div>
            <p className="text-xs font-bold text-[#F8FAFC] mb-1">
              기밀 유지 및 AI 학습 방지 (Zero Data Retention)
            </p>
            <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep">
              업로드한 계약서와 영업 정보는 비공개 저장소에 암호화되어 보관되며, AI 모델 학습에 절대 사용되지 않습니다.
            </p>
          </div>
        </div>

        {/* 갱신 횟수 카드 */}
        <div className="bg-[#13151C] text-[#F8FAFC] rounded-2xl p-5 mb-5 border border-white/10">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-sm font-semibold text-[#D1D5DB]">리포트 갱신(재분석) 횟수</p>
            <p className="text-lg font-extrabold tabular-nums text-[#F59E0B]">
              {remainingCount} <span className="text-xs text-[#717784] font-medium">/ 5회</span>
            </p>
          </div>
          <div className="w-full bg-white/10 rounded-full h-1.5 mb-3 overflow-hidden">
            <div
              className="bg-[#F59E0B] h-1.5 rounded-full transition-all"
              style={{ width: `${(remainingCount / 5) * 100}%` }}
            />
          </div>
          <p className="text-xs text-[#9CA3AF] leading-relaxed break-keep">
            사용 기한: <strong className="text-[#F8FAFC]">{expiryDate}</strong> · 협상 후 수정된 계약서를 다시 올려 재점검할 수 있습니다.
          </p>
        </div>

        {/* 법적 제공 권리 안내 */}
        <div className="bg-[#13151C] border border-white/10 rounded-2xl p-5 mb-6 text-sm">
          <p className="font-bold text-[#F8FAFC] flex items-center gap-1.5 mb-3">
            <Info size={16} className="text-[#F59E0B]" />
            아직 서류를 받지 못하셨나요?
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-[#9CA3AF] leading-relaxed border-l-2 border-[#F59E0B] pl-3.5">
            <li className="break-keep">
              <strong className="text-[#F8FAFC]">정보공개서 및 계약서:</strong> 계약 체결{' '}
              <strong className="text-[#F59E0B]">14일 전</strong> 서면 제공이 법적 의무입니다.
            </li>
            <li className="break-keep">
              <strong className="text-[#F8FAFC]">예상매출액 산정서:</strong> 중대형 가맹본부는 서면 제공이 필수입니다.
            </li>
          </ul>
        </div>

        {/* 업로드 슬롯 목록 */}
        <div className="space-y-3 mb-8">
          {DOC_TYPES.map((doc) => {
            const uploaded = uploads.find((u) => u.docType === doc.type)
            return (
              <div
                key={doc.type}
                className={cn(
                  'border rounded-2xl p-4 sm:p-5 transition-colors',
                  uploaded?.status === 'done'
                    ? 'border-[#F59E0B]/50 bg-[#F59E0B]/[0.08]'
                    : uploaded?.status === 'analyzing' || uploaded?.status === 'uploaded'
                    ? 'border-white/20 bg-[#161820]'
                    : uploaded?.status === 'error'
                    ? 'border-rose-500/40 bg-rose-500/10'
                    : 'border-white/10 bg-[#13151C]'
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#F8FAFC]">{doc.label}</span>
                      {doc.important && (
                        <span className="text-[11px] font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 px-2 py-0.5 rounded-full">
                          권장
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{doc.desc}</p>
                    {uploaded && (
                      <p className="text-xs text-[#D1D5DB] mt-1.5 truncate">
                        {uploaded.filename}
                      </p>
                    )}
                    {uploaded?.status === 'done' && (
                      <p className="text-xs font-bold text-[#F59E0B] mt-1 tabular-nums">
                        {uploaded.extractionCount ?? 0}개 항목 추출 완료
                      </p>
                    )}
                    {uploaded?.status === 'error' && (
                      <p className="text-xs text-rose-400 mt-1">
                        {uploaded.errorMessage || '문서 분석에 실패했습니다. 텍스트 기반 PDF인지 확인해 주세요.'}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {(!uploaded || uploaded.status === 'error') && (
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] bg-[#161820] border border-white/15 hover:border-[#F59E0B]/50 hover:text-[#F59E0B] px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors min-h-[40px]">
                        <Upload size={14} />
                        {uploaded?.status === 'error' ? '다시 선택' : '업로드'}
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleFileSelect(doc.type, file)
                          }}
                        />
                      </label>
                    )}
                    {(uploaded?.status === 'analyzing' || uploaded?.status === 'uploaded') && (
                      <Loader2 className="animate-spin text-[#F59E0B]" size={20} />
                    )}
                    {uploaded?.status === 'done' && (
                      <CheckCircle2 className="text-[#F59E0B]" size={20} />
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* 하단 분석 시작 버튼 */}
        <div className="sticky bottom-4 pb-[env(safe-area-inset-bottom,0px)]">
          <button
            onClick={handleCalculate}
            disabled={isBusy}
            className={cn(
              'w-full font-bold py-4 rounded-xl text-base transition-all flex items-center justify-center gap-2',
              isBusy
                ? 'bg-[#1E222D] text-[#6B7280] cursor-not-allowed'
                : 'bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] active:scale-[0.98] cursor-pointer shadow-lg shadow-black/40'
            )}
          >
            {isCalculating ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                리포트 생성 중...
              </>
            ) : (
              <>
                최종 리포트 생성하기
                <ArrowRight size={17} />
              </>
            )}
          </button>
          <p className="text-center text-xs text-[#717784] mt-2">
            업로드 문서가 없어도 설문 답변만으로 리포트를 생성할 수 있습니다.
          </p>
        </div>
      </main>
    </div>
  )
}
