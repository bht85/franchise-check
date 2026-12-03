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
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D1D5DB] hover:text-[#F59E0B] bg-[#161820] border border-white/12 hover:border-[#F59E0B]/50 px-3 py-1.5 rounded-full transition-all active:scale-[0.97] cursor-pointer print:border-slate-300 print:text-slate-700"
    >
      {copied ? <Check size={12} className="text-[#F59E0B]" /> : <Copy size={12} />}
      {copied ? '복사됨' : '질문 복사'}
    </button>
  )
}
