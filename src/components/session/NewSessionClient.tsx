'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function NewSessionClient() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    brand_name: '',
    hq_name: '',
    consultation_date: '',
    consultant_name: '',
  })

  const handleChange = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleCreate = async () => {
    if (!form.brand_name.trim() || !form.hq_name.trim()) {
      setError('브랜드명과 본사명은 필수입니다.')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error ?? '세션 생성 실패')
      }

      router.push(`/session/${data.session.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다.')
      setIsLoading(false)
    }
  }

  const fieldClass =
    'w-full bg-[#161820] border border-white/12 rounded-xl px-4 py-3.5 text-base font-medium text-[#F8FAFC] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 focus:outline-none transition-all placeholder:text-[#6B7280]'
  const labelClass = 'block text-sm font-semibold text-[#F8FAFC] mb-2'

  const canSubmit = !isLoading && Boolean(form.brand_name.trim()) && Boolean(form.hq_name.trim())

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-[#F8FAFC] flex flex-col">
      {/* 상단 바 */}
      <header className="sticky top-0 z-30 h-16 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-2xl h-full mx-auto px-4 sm:px-6 flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="min-h-[40px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#9CA3AF] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
            뒤로
          </button>
          <span className="font-bold text-sm text-[#F8FAFC]">새 브랜드 검증</span>
          <div className="w-12" />
        </div>
      </header>

      {/* 메인 */}
      <main className="flex-1 flex items-start justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-2xl space-y-6">
          <div>
            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-sm font-black tracking-wider text-[#F59E0B] tabular-nums">
                NEW CHECK
              </span>
              <span className="text-xs text-[#717784]">기본 브랜드 등록</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F8FAFC] tracking-tight mb-2 break-keep">
              어떤 프랜차이즈를{' '}
              <span className="text-[#F59E0B]">계약 검토</span> 중이신가요?
            </h1>
            <p className="text-sm sm:text-base text-[#9CA3AF] break-keep">
              브랜드 이름과 본사 정보만 입력하면 바로 진단을 시작할 수 있습니다.
            </p>
          </div>

          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-6 sm:p-8 space-y-5">
            <div>
              <label htmlFor="brand_name" className={labelClass}>
                브랜드 이름 <span className="text-[#F59E0B]">*</span>
              </label>
              <input
                id="brand_name"
                type="text"
                placeholder="예: 컴포즈커피"
                value={form.brand_name}
                onChange={(e) => handleChange('brand_name', e.target.value)}
                className={fieldClass}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="hq_name" className={labelClass}>
                본사(가맹본부) 이름 <span className="text-[#F59E0B]">*</span>
              </label>
              <input
                id="hq_name"
                type="text"
                placeholder="예: (주)제이엠커피컴퍼니"
                value={form.hq_name}
                onChange={(e) => handleChange('hq_name', e.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label htmlFor="consultation_date" className={labelClass}>
                  본사 상담일 <span className="text-xs font-normal text-[#717784]">(선택)</span>
                </label>
                <input
                  id="consultation_date"
                  type="date"
                  value={form.consultation_date}
                  onChange={(e) => handleChange('consultation_date', e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="consultant_name" className={labelClass}>
                  상담 담당자 <span className="text-xs font-normal text-[#717784]">(선택)</span>
                </label>
                <input
                  id="consultant_name"
                  type="text"
                  placeholder="예: 김민수 팀장"
                  value={form.consultant_name}
                  onChange={(e) => handleChange('consultant_name', e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>
          </div>

          {/* 진행 안내 */}
          <div className="bg-[#13151C] rounded-2xl p-5 sm:p-6 border border-white/10">
            <div className="border-l-2 border-[#F59E0B] pl-3.5 mb-4">
              <p className="text-sm font-bold text-[#F8FAFC]">진단 진행 안내</p>
            </div>
            <ul className="space-y-3 text-sm text-[#9CA3AF]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-[#F59E0B] shrink-0 mt-0.5" />
                <span className="break-keep">
                  <strong className="text-[#F8FAFC] font-semibold">빠른 진단 (약 3분):</strong>{' '}
                  핵심 9개 문항으로 현재 계약 준비도를 먼저 확인합니다.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-[#F59E0B] shrink-0 mt-0.5" />
                <span className="break-keep">
                  <strong className="text-[#F8FAFC] font-semibold">카테고리 정밀 점검:</strong>{' '}
                  6개 영역을 원하는 순서대로 점검하며, 모르는 항목은 비워두고 넘어갈 수 있습니다.
                </span>
              </li>
            </ul>
          </div>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3.5 text-sm text-rose-300 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          <button
            onClick={handleCreate}
            disabled={!canSubmit}
            className={cn(
              'w-full font-bold py-4 rounded-xl transition-all text-base flex items-center justify-center gap-2',
              canSubmit
                ? 'bg-[#F59E0B] text-[#0B0C10] hover:bg-[#FBBF24] active:scale-[0.98] cursor-pointer'
                : 'bg-[#1E222D] text-[#6B7280] cursor-not-allowed'
            )}
          >
            {isLoading ? (
              '세션 만드는 중...'
            ) : (
              <>
                빠른 진단 시작하기
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  )
}
