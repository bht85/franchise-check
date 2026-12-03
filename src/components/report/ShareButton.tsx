'use client'

import { useState } from 'react'
import { Share2, Check } from 'lucide-react'

export default function ShareButton({ shareUrl }: { shareUrl: string }) {
  const [copied, setCopied] = useState(false)

  const handleShare = async () => {
    if (typeof navigator !== 'undefined') {
      if (navigator.share) {
        try {
          await navigator.share({ title: '프랜차이즈 검증 리포트', url: shareUrl })
          return
        } catch {}
      }
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="flex-1 bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#334155] text-[#0F1C2E] dark:text-white font-semibold py-3.5 rounded-xl hover:bg-[#F1F4F8] dark:hover:bg-[#182234] active:scale-[0.98] flex items-center justify-center gap-2 text-sm transition-all cursor-pointer"
    >
      {copied ? <Check size={16} className="text-[#059669]" /> : <Share2 size={16} />}
      {copied ? '공유 링크 복사됨' : '리포트 링크 공유'}
    </button>
  )
}
