'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { ArrowLeft, Loader2, ShieldCheck, FileSearch, CheckCircle2 } from 'lucide-react'

export default function LoginPage() {
  const supabase = createSupabaseBrowserClient()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleKakaoLogin = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'kakao',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) throw error
    } catch (err) {
      setError(err instanceof Error ? err.message : '카카오 로그인에 실패했습니다.')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0F1A] flex flex-col md:flex-row">
      {/* 왼쪽 브랜드 패널 (데스크톱) */}
      <div className="hidden md:flex md:w-[46%] lg:w-1/2 bg-[#0F1C2E] text-white flex-col justify-between p-12 lg:p-16">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 mb-14">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/15"
            />
            <span className="font-bold text-lg tracking-tight">가맹검증</span>
          </Link>

          <h2 className="text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight mb-5 break-keep">
            계약서에 서명하기 전,
            <br />
            <span className="text-[#34D399]">빠진 확인부터</span> 점검하세요.
          </h2>
          <p className="text-slate-300 text-base leading-relaxed max-w-md break-keep">
            상담에서 들은 조건과 정보공개서 수치를 나란히 비교해, 계약 전 꼭 물어봐야 할 항목만 정리해 드립니다.
          </p>
        </div>

        <div className="space-y-3.5 pt-10 border-t border-white/10">
          {[
            { icon: ShieldCheck, text: '첫 번째 프랜차이즈 기본 검증 무료 제공' },
            { icon: FileSearch, text: '정보공개서와 가맹계약서 PDF 자동 비교' },
            { icon: CheckCircle2, text: '입력 내용 자동 저장 및 언제든 이어서 점검' },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-3 text-sm text-slate-200">
              <Icon size={17} className="text-[#34D399] shrink-0" />
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 오른쪽 로그인 영역 */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-10 sm:p-10">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F1C2E] dark:hover:text-white transition-colors mb-6"
          >
            <ArrowLeft size={16} />
            메인으로 돌아가기
          </Link>

          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-7 sm:p-9 shadow-[0_16px_40px_-24px_rgba(15,28,46,0.16)]">
            <div className="flex md:hidden items-center gap-2.5 mb-7">
              <img
                src="/logo.jpg"
                alt="가맹검증 로고"
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-black/5"
              />
              <span className="font-bold text-base text-[#0F1C2E] dark:text-white">가맹검증</span>
            </div>

            <h1 className="text-2xl sm:text-[26px] font-bold text-[#0F1C2E] dark:text-white tracking-tight mb-2">
              시작하기
            </h1>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed mb-8 break-keep">
              별도의 회원가입이나 비밀번호 없이, 카카오톡 계정으로 바로 로그인하고 진행 내역을 안전하게 저장하세요.
            </p>

            {error && (
              <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl p-3.5 text-sm text-rose-700 dark:text-rose-300 mb-6">
                {error}
              </div>
            )}

            <button
              onClick={handleKakaoLogin}
              disabled={isLoading}
              className="w-full bg-[#FEE500] text-[#191919] font-semibold py-4 px-5 rounded-xl text-base hover:bg-[#F5DC00] transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2.5 shadow-xs cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={19} />
                  로그인 연결 중...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 3c-5.52 0-10 3.58-10 8 0 2.86 1.8 5.37 4.5 6.78l-1.16 4.34c-.1.38.3.7.64.5l4.13-2.76c.62.1 1.25.16 1.89.16 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
                  </svg>
                  카카오로 3초 만에 시작하기
                </>
              )}
            </button>

            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] text-center mt-6 leading-relaxed break-keep">
              로그인 시 입력하신 진단 정보와 업로드 문서는 본인 계정에만 비공개로 저장됩니다.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
