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
    <div className="divide-y divide-white/8">
      {news.map((item, idx) => (
        <a
          key={idx}
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="group block py-3.5 first:pt-1 last:pb-1 transition-colors cursor-pointer"
        >
          <h3 className="text-sm font-semibold text-[#F1F5F9] leading-snug mb-1.5 group-hover:text-[#F59E0B] transition-colors line-clamp-2 break-keep">
            {item.title}
          </h3>
          <div className="flex items-center justify-between gap-2 text-xs text-[#717784]">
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
