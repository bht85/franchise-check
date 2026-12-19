/**
 * 서비스 운영자 · 사업자 · 연락처 공개 정보
 * 아래 대괄호([ ]) 안의 플레이스홀더를 실제 사업자 정보로 채워 넣으면
 * 푸터, 회사 소개(/about), 문의(/contact), 이용약관(/terms), 개인정보처리방침(/privacy) 및 JSON-LD 스키마에 일괄 반영됩니다.
 */
export const OPERATOR_INFO = {
  serviceName: '가맹검증',
  domain: 'https://www.fc-check.shop',
  companyName: '[상호 또는 운영자명 입력]',
  representative: '[대표자명 입력]',
  businessRegNo: '[사업자등록번호 000-00-00000]',
  ecommerceRegNo: '[통신판매업신고 제0000-서울OO-0000호]',
  address: '[사업장 주소를 입력하세요]',
  contactEmail: '[contact@fc-check.shop]',
  contactPhone: '[연락처 02-0000-0000]',
  supportHours: '평일 10:00 ~ 18:00 (주말·공휴일 휴무)',
  cpoName: '[개인정보 보호책임자 성명 입력]',
  cpoTitle: '[대표 / 개인정보 보호책임자]',
  cpoEmail: '[privacy@fc-check.shop]',
  cpoPhone: '[02-0000-0000]',
} as const

/**
 * 한시적 무료 프로모션 운영 설정
 * 관리자 환경변수(NEXT_PUBLIC_PROMO_END_DATE) 또는 아래 promoEndDate 값을 채우면
 * 홈, 대시보드, 이용 안내(/pricing), 이용약관(/terms)에 일괄 반영됩니다.
 * 실제 종료일이 확정되기 전(대괄호 플레이스홀더/빈 값)에는 종료일 문구를 화면에 노출하지 않습니다.
 */
export const PROMO_INFO = {
  promoEndDate:
    process.env.NEXT_PUBLIC_PROMO_END_DATE?.trim() ||
    '[프로모션 종료일 입력: 예) 2026년 O월 O일 24:00까지]',
  maxFreeBrands: 30,
  dailyAiScanLimit: 5,
  postPromoPolicy:
    '무료 기간 중 저장·생성한 계약 검증 세션과 리포트는 프로모션 종료 후에도 계속 무료 열람할 수 있으며, 유료 전환 시 적용 최소 7일 전 공지하고 이용자 동의 없이 자동 결제하지 않습니다.',
} as const

export function isRealOperatorField(value: string): boolean {
  const trimmed = value.trim()
  return Boolean(trimmed) && !(trimmed.startsWith('[') && trimmed.endsWith(']'))
}

export function getPublishedPromoEndDate(): string | null {
  return isRealOperatorField(PROMO_INFO.promoEndDate) ? PROMO_INFO.promoEndDate.trim() : null
}

export function getPublishedOperatorInfo() {
  return {
    serviceName: OPERATOR_INFO.serviceName,
    domain: OPERATOR_INFO.domain,
    companyName: isRealOperatorField(OPERATOR_INFO.companyName) ? OPERATOR_INFO.companyName : null,
    representative: isRealOperatorField(OPERATOR_INFO.representative) ? OPERATOR_INFO.representative : null,
    businessRegNo: isRealOperatorField(OPERATOR_INFO.businessRegNo) ? OPERATOR_INFO.businessRegNo : null,
    ecommerceRegNo: isRealOperatorField(OPERATOR_INFO.ecommerceRegNo) ? OPERATOR_INFO.ecommerceRegNo : null,
    address: isRealOperatorField(OPERATOR_INFO.address) ? OPERATOR_INFO.address : null,
    contactEmail: isRealOperatorField(OPERATOR_INFO.contactEmail) ? OPERATOR_INFO.contactEmail : null,
    contactPhone: isRealOperatorField(OPERATOR_INFO.contactPhone) ? OPERATOR_INFO.contactPhone : null,
  }
}
