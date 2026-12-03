'use client'

import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:text-[#059669] dark:hover:text-[#34D399] border border-[#E2E8F0] dark:border-[#334155] hover:border-[#059669]/50 px-3 py-1.5 rounded-full transition-all active:scale-[0.97] cursor-pointer"
    >
      {copied ? <Check size={12} className="text-[#059669]" /> : <Copy size={12} />}
      {copied ? '복사됨' : '질문 복사'}
    </button>
  )
}
