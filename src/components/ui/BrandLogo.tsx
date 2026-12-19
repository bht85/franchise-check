import { cn } from '@/lib/utils'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

/**
 * 네트워크 로딩 지연 없이 즉시 렌더링되는 브랜드 마크 (초기 빈 사각형 방지)
 */
export default function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  const sizeClass =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-9 h-9 rounded-xl' : 'w-8 h-8 rounded-lg'
  const svgSize = size === 'sm' ? 16 : size === 'lg' ? 20 : 18

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex items-center justify-center shrink-0 bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-[#0B0C10] shadow-sm ring-1 ring-[#FBBF24]/40 select-none',
        sizeClass,
        className
      )}
    >
      <svg
        width={svgSize}
        height={svgSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.5L4.5 5.8V11.6C4.5 16.5 7.7 20.9 12 22.3C16.3 20.9 19.5 16.5 19.5 11.6V5.8L12 2.5Z"
          fill="#0B0C10"
          fillOpacity="0.16"
          stroke="#0B0C10"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M9 12.2L11.2 14.4L15.4 9.8"
          stroke="#0B0C10"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}
