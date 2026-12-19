'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { trackFunnelEvent } from '@/lib/analytics'
import { ArrowLeft, ChevronDown, Loader2, Mail } from 'lucide-react'

export default function LoginClient() {
  const supabase = createSupabaseBrowserClient()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [showEmailLogin, setShowEmailLogin] = useState(false)
  const [showResetForm, setShowResetForm] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [kakaoError, setKakaoError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [resetNotice, setResetNotice] = useState<string | null>(null)

  const getSafeRedirect = () => {
    const params = new URLSearchParams(window.location.search)
    const rawNext = params.get('redirect_to') ?? ''
    return rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : ''
  }

  const handleKakaoLogin = async () => {
    setIsLoading(true)
    setKakaoError(null)
    setEmailError(null)
    trackFunnelEvent('login_click', { channel: 'kakao' })
    try {
      const safeNext = getSafeRedirect()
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
      setKakaoError(err instanceof Error ? err.message : '카카오 로그인에 실패했습니다.')
      setIsLoading(false)
    }
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setEmailError('이메일과 비밀번호를 모두 입력해 주세요.')
      return
    }
    setIsLoading(true)
    setEmailError(null)
    setResetNotice(null)
    trackFunnelEvent('login_click', { channel: 'email' })
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (signInErr) throw signInErr
      trackFunnelEvent('login_complete', { channel: 'email' })
      const safeNext = getSafeRedirect()
      router.push(safeNext || '/dashboard')
      router.refresh()
    } catch (err) {
      setEmailError(
        err instanceof Error && err.message.includes('Invalid login credentials')
          ? '이메일 또는 비밀번호가 올바르지 않습니다.'
          : err instanceof Error
          ? err.message
          : '이메일 로그인에 실패했습니다.'
      )
      setIsLoading(false)
    }
  }

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      setEmailError('비밀번호 재설정 링크를 받을 이메일 주소를 입력해 주세요.')
      return
    }
    setIsLoading(true)
    setEmailError(null)
    setResetNotice(null)
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      })
      if (resetErr) throw resetErr
      setResetNotice('입력하신 이메일로 비밀번호 재설정 안내를 전송했습니다.')
    } catch (err) {
      setEmailError(
        err instanceof Error ? err.message : '재설정 메일 전송에 실패했습니다. 잠시 후 다시 시도해 주세요.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#0B0C10] text-white flex flex-col md:flex-row">
      {/* 왼쪽 에디토리얼 다크 포토 패널 */}
      <div className="hidden md:flex md:w-[48%] lg:w-1/2 relative overflow-hidden bg-[#12141B] flex-col justify-center gap-10 p-12 lg:p-16 border-r border-white/10">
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
          <Link href="/" className="inline-flex items-center gap-2.5 mb-8">
            <Image
              src="/logo.jpg"
              alt="가맹검증 로고"
              width={36}
              height={36}
              priority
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
            { title: '기간 한정 계약 검증 · AI 스캔 무료', desc: '창업 조건 10초 입력 시 최대 30개 브랜드 · AI 스캔 일 5회 무료' },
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
              <Image
                src="/logo.jpg"
                alt="가맹검증 로고"
                width={32}
                height={32}
                priority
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

            {kakaoError && (
              <div className="bg-rose-500/12 border border-rose-500/30 rounded-xl p-3.5 text-sm text-rose-300 mb-6">
                {kakaoError}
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

            <div className="mt-4 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setShowEmailLogin((prev) => !prev)
                  setShowResetForm(false)
                  setEmailError(null)
                  setResetNotice(null)
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white py-1.5 cursor-pointer transition-colors"
              >
                <Mail size={13} />
                이메일 계정으로 로그인
                <ChevronDown
                  size={13}
                  className={`transition-transform ${showEmailLogin ? 'rotate-180' : ''}`}
                />
              </button>

              {showEmailLogin && (
                <div className="mt-3 space-y-2.5">
                  {!showResetForm ? (
                    <form onSubmit={handleEmailLogin} className="space-y-2.5">
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="이메일 주소"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          setEmailError(null)
                        }}
                        disabled={isLoading}
                        className="w-full min-h-[44px] bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
                      />
                      <input
                        type="password"
                        autoComplete="current-password"
                        placeholder="비밀번호"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          setEmailError(null)
                        }}
                        disabled={isLoading}
                        className="w-full min-h-[44px] bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
                      />
                      {emailError && (
                        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                          {emailError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isLoading ? '로그인 중...' : '이메일로 로그인'}
                      </button>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setShowResetForm(true)
                            setEmailError(null)
                            setResetNotice(null)
                          }}
                          className="text-xs text-[#9CA3AF] hover:text-[#F59E0B] underline cursor-pointer py-1"
                        >
                          비밀번호 찾기
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handlePasswordReset} className="space-y-2.5">
                      <p className="text-xs text-[#9CA3AF] break-keep">
                        가입한 이메일 주소를 입력하시면 비밀번호 재설정 링크를 보내드립니다.
                      </p>
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="가입된 이메일 주소"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          setEmailError(null)
                        }}
                        disabled={isLoading}
                        className="w-full min-h-[44px] bg-[#0B0C10] border border-white/15 focus:border-[#F59E0B] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-[#6B7280]"
                      />
                      {emailError && (
                        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                          {emailError}
                        </p>
                      )}
                      {resetNotice && (
                        <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
                          {resetNotice}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowResetForm(false)
                            setEmailError(null)
                            setResetNotice(null)
                          }}
                          className="px-3 min-h-[44px] rounded-xl bg-white/6 hover:bg-white/12 text-xs font-semibold text-[#9CA3AF] cursor-pointer"
                        >
                          돌아가기
                        </button>
                        <button
                          type="submit"
                          disabled={isLoading}
                          className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#FBBF24] text-sm font-bold text-[#0B0C10] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {isLoading ? '전송 중...' : '재설정 메일 보내기'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>

            <p className="text-xs text-[#717784] text-center mt-5 leading-relaxed break-keep">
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
