'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { trackFunnelEvent } from '@/lib/analytics'
import { ArrowLeft, Loader2 } from 'lucide-react'

export default function LoginClient() {
  const supabase = createSupabaseBrowserClient()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleKakaoLogin = async () => {
    setIsLoading(true)
    setError(null)
    trackFunnelEvent('login_click', { channel: 'kakao' })
    try {
      const params = new URLSearchParams(window.location.search)
      const rawNext = params.get('redirect_to') ?? ''
      const safeNext =
        rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : ''
      const callbackUrl = safeNext
        ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`
        : `${window.location.origin}/auth/callback`
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'kakao',
        options: {
          redirectTo: callbackUrl,
        },
      })
      if (error) throw error
    } catch (err) {
      setError(err instanceof Error ? err.message : '카카오 로그인에 실패했습니다.')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white flex flex-col md:flex-row">
      {/* 왼쪽 에디토리얼 다크 포토 패널 */}
      <div className="hidden md:flex md:w-[48%] lg:w-1/2 relative overflow-hidden bg-[#12141B] flex-col justify-between p-12 lg:p-16 border-r border-white/10">
        <div className="absolute inset-0 pointer-events-none select-none">
          <Image
            src="/images/questions/q-entrepreneur-check.jpg"
            alt="계약 자료를 검토하는 예비 창업자"
            fill
            priority
            sizes="50vw"
            className="object-cover object-center opacity-50"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,12,16,0.92) 0%, rgba(11,12,16,0.78) 55%, rgba(11,12,16,0.94) 100%)',
            }}
          />
        </div>

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-14">
            <img
              src="/logo.jpg"
              alt="가맹검증 로고"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/15"
            />
            <span className="font-bold text-lg tracking-tight text-white">가맹검증</span>
          </Link>

          <h2 className="text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight mb-5 break-keep">
            계약서에 서명하기 전,
            <br />
            <span className="text-[#F59E0B]">빠진 확인</span>부터 점검하세요.
          </h2>
          <p className="text-[#CBD5E1] text-base leading-relaxed max-w-md break-keep">
            상담에서 들은 조건과 정보공개서 수치를 나란히 비교해, 계약 전 꼭 물어봐야 할 항목만 정리해 드립니다.
          </p>
        </div>

        <div className="relative z-10 divide-y divide-white/10 border-t border-white/10 pt-4">
          {[
            { title: '한시적 전 기능 무료 검증', desc: '창업 조건(지역·업종·자본·시기) 10초 입력 시 무제한 무료' },
            { title: 'PDF · 사진 AI 서류 대조', desc: '정보공개서와 가맹계약서 주의 조항 원문 스캔' },
            { title: '안전한 비공개 저장', desc: '검토 내역은 본인 계정에만 격리되며 본사에 제공되지 않음' },
          ].map((item) => (
            <div key={item.title} className="py-3.5">
              <div className="border-l-2 border-[#F59E0B] pl-3">
                <p className="text-sm font-bold text-white">{item.title}</p>
                <p className="text-xs text-[#9CA3AF] mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 오른쪽 로그인 패널 */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-10 sm:p-10">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-[#9CA3AF] hover:text-white transition-colors mb-6"
          >
            <ArrowLeft size={16} />
            메인으로 돌아가기
          </Link>

          <div className="bg-[#13151C] rounded-2xl border border-white/10 p-7 sm:p-9 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)]">
            <div className="flex md:hidden items-center gap-2.5 mb-7">
              <img
                src="/logo.jpg"
                alt="가맹검증 로고"
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-white/15"
              />
              <span className="font-bold text-base text-white">가맹검증</span>
            </div>

            <h1 className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tight mb-2">
              카카오로 <span className="text-[#F59E0B]">3초 만에</span> 시작하기
            </h1>
            <p className="text-sm text-[#9CA3AF] leading-relaxed mb-8 break-keep">
              별도의 회원가입이나 비밀번호 없이, 카카오톡 계정으로 로그인하고 진행 내역을 언제든 이어서 점검하세요.
            </p>

            {error && (
              <div className="bg-rose-500/12 border border-rose-500/30 rounded-xl p-3.5 text-sm text-rose-300 mb-6">
                {error}
              </div>
            )}

            <button
              onClick={handleKakaoLogin}
              disabled={isLoading}
              className="w-full bg-[#FEE500] text-[#191919] font-bold py-4 px-5 rounded-xl text-base hover:bg-[#F5DC00] transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2.5 cursor-pointer"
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
                  카카오로 시작하기
                </>
              )}
            </button>

            <p className="text-xs text-[#717784] text-center mt-6 leading-relaxed break-keep">
              검토 내역은 본인 계정에만 비공개 저장되며 가맹본부에 제공되지 않습니다.{' '}
              <Link href="/privacy" className="underline text-[#9CA3AF] hover:text-white">
                개인정보처리방침
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
