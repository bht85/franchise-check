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
