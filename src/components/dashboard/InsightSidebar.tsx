import { Newspaper, ExternalLink } from 'lucide-react'
import NewsListClient from './NewsListClient'
import { getCachedGoogleNews } from '@/lib/news'

export default async function InsightSidebar() {
  const news = await getCachedGoogleNews('프랜차이즈 창업')

  return (
    <div className="bg-[#13151C] rounded-2xl p-5 sm:p-6 border border-white/10 static lg:sticky lg:top-24">
      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/12 text-[#F59E0B] flex items-center justify-center shrink-0">
          <Newspaper size={16} />
        </div>
        <h2 className="font-bold text-white text-base">프랜차이즈 인사이트</h2>
      </div>
      <p className="text-xs text-[#9CA3AF] mb-5 leading-relaxed">
        창업 전 알아두면 좋은 업계 동향과 최신 뉴스입니다.
      </p>

      {news.length === 0 ? (
        <div className="text-sm text-[#9CA3AF] py-5 text-center bg-white/5 rounded-xl">
          새로운 소식을 불러올 수 없습니다.
        </div>
      ) : (
        <NewsListClient news={news} />
      )}

      <a
        href="https://news.google.com/search?q=%ED%94%84%EB%9E%9C%EC%B0%A8%EC%9D%B4%EC%A6%88+%EC%B0%BD%EC%97%85&hl=ko&gl=KR&ceid=KR:ko"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 flex items-center justify-center gap-1.5 w-full py-2.5 min-h-[42px] bg-white/6 border border-white/10 text-xs font-semibold text-[#CBD5E1] rounded-xl hover:bg-white/10 hover:text-white transition-colors"
      >
        더 많은 뉴스 보기
        <ExternalLink size={13} />
      </a>
    </div>
  )
}
