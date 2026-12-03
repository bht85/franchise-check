'use client'

import { formatDistanceToNow } from 'date-fns'
import { ko } from 'date-fns/locale'

interface NewsItem {
  title: string
  link: string
  pubDate: string
  source: string
}

export default function NewsListClient({ news }: { news: NewsItem[] }) {
  return (
    <div className="divide-y divide-[#F1F4F8] dark:divide-[#1E293B]">
      {news.map((item, idx) => (
        <a
          key={idx}
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="group block py-3.5 first:pt-1 last:pb-1 transition-colors cursor-pointer"
        >
          <h3 className="text-sm font-semibold text-[#0F1C2E] dark:text-[#F1F5F9] leading-snug mb-1.5 group-hover:text-[#059669] dark:group-hover:text-[#34D399] transition-colors line-clamp-2 break-keep">
            {item.title}
          </h3>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="truncate">{item.source}</span>
            <span className="shrink-0 tabular-nums">
              {formatDistanceToNow(new Date(item.pubDate), {
                addSuffix: true,
                locale: ko,
              })}
            </span>
          </div>
        </a>
      ))}
    </div>
  )
}
