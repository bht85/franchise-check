/**
 * 프랜차이즈 공식 브랜드명에서 영문·괄호 병기를 정리한 짧은 한글 정규 슬러그를 생성
 * 예: "메가엠지씨커피(MEGA MGC COFFEE)" → "메가엠지씨커피"
 */
export function getBrandCanonicalSlug(brandName: string): string {
  const cleaned = brandName.replace(/\//g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''

  // 한글/숫자 앞뒤의 영문·부가 괄호 제거 (단, 제거 후 비어 있거나 1글자 이하이면 원문 유지)
  const stripped = cleaned
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (stripped.length >= 2) {
    return stripped
  }
  return cleaned
}

export function buildBrandDetailHref(brandName: string): string {
  const slug = getBrandCanonicalSlug(brandName)
  return `/brand/${encodeURIComponent(slug || brandName.trim())}`
}
