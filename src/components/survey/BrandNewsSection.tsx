import { Newspaper } from 'lucide-react'
import { getCachedGoogleNews } from '@/lib/news'

export default async function BrandNewsSection({ brandName }: { brandName: string }) {
  const newsList = await getCachedGoogleNews(brandName)
  if (!newsList || newsList.length === 0) return null

  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] p-6 mb-8">
      <div className="flex items-center gap-2 mb-4">
        <Newspaper size={16} className="text-[#059669] dark:text-[#34D399]" />
        <h2 className="text-sm font-bold text-[#0F1C2E] dark:text-white">{brandName} 최근 뉴스</h2>
      </div>
      <div className="divide-y divide-[#F1F4F8] dark:divide-[#1E293B]">
        {newsList.map((news, idx) => {
          const d = new Date(news.pubDate)
          const dateStr = Number.isNaN(d.getTime())
            ? ''
            : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
                d.getDate()
              ).padStart(2, '0')}`

          return (
            <a
              key={idx}
              href={news.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block py-3 first:pt-0 last:pb-0 group"
            >
              <div className="text-sm font-medium text-[#0F1C2E] dark:text-[#F1F5F9] group-hover:text-[#059669] dark:group-hover:text-[#34D399] leading-snug line-clamp-2 transition-colors">
                {news.title}
              </div>
              {dateStr && (
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums">
                  {dateStr}
                </div>
              )}
            </a>
          )
        })}
      </div>
      <p className="text-[11px] text-[#94A3B8] mt-4">Google News 검색 결과 기준</p>
    </div>
  )
}
