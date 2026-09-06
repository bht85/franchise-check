'use client'

import { Share2 } from 'lucide-react'

export default function ShareButton({ shareUrl }: { shareUrl: string }) {
  const handleShare = async () => {
    if (typeof navigator !== 'undefined') {
      if (navigator.share) {
        try {
          await navigator.share({ title: '프랜차이즈 검증 리포트', url: shareUrl })
          return
        } catch {}
      }
      await navigator.clipboard.writeText(shareUrl)
      alert('링크가 복사되었습니다.')
    }
  }

  return (
    <button
      onClick={handleShare}
      className="flex-1 border-2 border-gray-200 text-gray-600 font-medium py-3.5 rounded-xl hover:border-gray-300 active:bg-gray-100 active:scale-[0.99] flex items-center justify-center gap-2 text-sm transition-all"
    >
      <Share2 size={16} />
      링크 공유
    </button>
  )
}
