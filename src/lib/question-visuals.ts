export type VisualThemeKey =
  | 'capital'
  | 'consultation'
  | 'interior'
  | 'sales'
  | 'storefront'
  | 'contract'
  | 'verification'

export interface QuestionVisualMeta {
  image: string
  alt: string
  theme: VisualThemeKey
  focusLabel: string
  highlightKeyword: string
  meaningHint: string
}

const THEME_ASSETS: Record<VisualThemeKey, { image: string; alt: string }> = {
  capital: {
    image: '/images/questions/q-capital.jpg',
    alt: '창업 자금과 대출 계획을 정리하는 책상',
  },
  consultation: {
    image: '/images/questions/q-owner-review.jpg',
    alt: '상담 내용과 본사 수치를 비교 점검하는 예비 점주',
  },
  interior: {
    image: '/images/questions/q-interior.jpg',
    alt: '매장 인테리어 도면과 자재 샘플',
  },
  sales: {
    image: '/images/questions/q-sales.jpg',
    alt: '매출과 손익 계산을 검토하는 서류',
  },
  storefront: {
    image: '/images/hero-dusk-storefront.jpg',
    alt: '매장 오픈 전 계약서와 상권을 살피는 예비 창업자',
  },
  contract: {
    image: '/images/hero-dossier.jpg',
    alt: '가맹계약서와 정보공개서 바인더',
  },
  verification: {
    image: '/images/questions/q-entrepreneur-check.jpg',
    alt: '정보공개서와 계약 자료를 교차 검증하는 창업자',
  },
}

const QUESTION_VISUAL_MAP: Record<
  string,
  {
    theme: VisualThemeKey
    focusLabel: string
    highlightKeyword: string
    meaningHint: string
  }
> = {
  // STEP 1: 나의 창업 상황
  own_capital: {
    theme: 'capital',
    focusLabel: '자금 안전성 기준',
    highlightKeyword: '자기자본',
    meaningHint: '총 초기 투자금 대비 자기자본 비율이 적정한지 판단하는 기준이 됩니다.',
  },
  loan_plan: {
    theme: 'capital',
    focusLabel: '레버리지 리스크',
    highlightKeyword: '대출',
    meaningHint: '대출 비중이 높을수록 매출 변동 시 고정비 압박이 커집니다.',
  },
  monthly_loan_payment: {
    theme: 'capital',
    focusLabel: '월 고정 상환액',
    highlightKeyword: '예상 원리금',
    meaningHint: '매출과 무관하게 매달 빠져나가는 고정 지출을 순수익 계산에 반영합니다.',
  },
  has_food_experience: {
    theme: 'storefront',
    focusLabel: '운영 난이도 점검',
    highlightKeyword: '운영 경험',
    meaningHint: '초보 창업자일수록 본사 교육 기간과 슈퍼바이저 지원 체계가 중요해집니다.',
  },
  operation_style: {
    theme: 'storefront',
    focusLabel: '인건비와 관리 구조',
    highlightKeyword: '직접 참여',
    meaningHint: '오토 운영 계획 여부에 따라 인건비 비중과 수익성 기준이 달라집니다.',
  },
  expected_employee_count: {
    theme: 'storefront',
    focusLabel: '인력 운영 계획',
    highlightKeyword: '직원 수',
    meaningHint: '예상 인력 규모가 인건비 추정치와 현실적으로 맞는지 대조합니다.',
  },
  target_monthly_profit: {
    theme: 'sales',
    focusLabel: '목표 수익 기준선',
    highlightKeyword: '목표하는 월 순수익',
    meaningHint: '원하는 순수익을 내기 위해 필요한 최소 월 매출 수준을 역산하는 데 쓰입니다.',
  },
  monthly_living_cost: {
    theme: 'capital',
    focusLabel: '최소 생계 방어선',
    highlightKeyword: '월 생활비',
    meaningHint: '초기 적자나 매출 부진 기간을 버틸 수 있는 예비자금 여유를 점검합니다.',
  },

  // STEP 3: 본사 상담 내용
  hq_claimed_monthly_sales: {
    theme: 'consultation',
    focusLabel: '구두 설명 기록',
    highlightKeyword: '월 평균 매출',
    meaningHint: '상담에서 들은 매출 수치를 정보공개서 및 점주 실제 매출과 대조하기 위해 남깁니다.',
  },
  hq_sales_is_average_of_all: {
    theme: 'consultation',
    focusLabel: '표본 왜곡 여부',
    highlightKeyword: '전체 매장의 평균',
    meaningHint: '상위 일부 매장 매출을 전체 평균처럼 안내받았는지 가려냅니다.',
  },
  hq_sales_doc_received: {
    theme: 'verification',
    focusLabel: '법적 의무 서류 확인',
    highlightKeyword: '문서로 받았나요',
    meaningHint: '중대형 가맹본부는 예상매출액 산정서를 서면으로 제공할 의무가 있습니다.',
  },
  hq_claimed_franchise_fee: {
    theme: 'consultation',
    focusLabel: '구두 안내 비용 기록',
    highlightKeyword: '가맹비(가입비)',
    meaningHint: '할인이나 면제 약속이 실제 계약서와 정보공개서 금액과 일치하는지 비교합니다.',
  },
  hq_claimed_total_cost: {
    theme: 'consultation',
    focusLabel: '총 투자금 범위 확인',
    highlightKeyword: '총 창업 예상 비용',
    meaningHint: '본사가 말한 총 창업비에 별도 공사와 운영자금이 빠져 있지 않은지 봅니다.',
  },
  hq_claimed_royalty: {
    theme: 'consultation',
    focusLabel: '로열티 설명 대조',
    highlightKeyword: '로열티(월 지급 수수료)',
    meaningHint: '상담 시 안내받은 로열티 면제 또는 정액 조건이 계약서 조항과 같은지 검증합니다.',
  },
  hq_claimed_royalty_amount: {
    theme: 'consultation',
    focusLabel: '로열티 부담 수준',
    highlightKeyword: '금액 또는 비율',
    meaningHint: '정액제인지 매출 연동 비율인지에 따라 월 고정비 구조가 달라집니다.',
  },
  hq_claimed_territory: {
    theme: 'consultation',
    focusLabel: '영업지역 구두 약속',
    highlightKeyword: '영업지역(상권) 보장',
    meaningHint: '구두로 약속받은 상권 보호 범위가 계약서에 그대로 적혀 있는지 확인합니다.',
  },

  // STEP 4: 투자금/비용 확인
  franchise_fee_confirmed: {
    theme: 'contract',
    focusLabel: '문서 확정 가맹비',
    highlightKeyword: '문서로 확인',
    meaningHint: '정보공개서와 계약서에 적힌 공식 가입비를 기준으로 초기 비용을 확정합니다.',
  },
  education_fee_confirmed: {
    theme: 'verification',
    focusLabel: '교육비 적정성',
    highlightKeyword: '교육비',
    meaningHint: '교육 기간과 커리큘럼 대비 과도한 교육비가 책정되지 않았는지 확인합니다.',
  },
  deposit_confirmed: {
    theme: 'contract',
    focusLabel: '예치 및 반환 보증금',
    highlightKeyword: '가맹보증금',
    meaningHint: '계약 종료 시 돌려받을 수 있는 보증금 조건과 반환 예외를 점검합니다.',
  },
  interior_cost_per_pyeong: {
    theme: 'interior',
    focusLabel: '평당 인테리어 단가',
    highlightKeyword: '인테리어 비용',
    meaningHint: '실제 매장 평수를 곱했을 때 총 인테리어 예산이 감당 가능한지 확인합니다.',
  },
  extra_construction_cost_checked: {
    theme: 'interior',
    focusLabel: '숨은 별도 공사비',
    highlightKeyword: '별도 공사 항목',
    meaningHint: '철거, 냉난방, 전기 및 가스 증설 등 추가 공사비로 예산이 20~30% 늘 수 있습니다.',
  },
  equipment_cost_confirmed: {
    theme: 'storefront',
    focusLabel: '주방 및 장비 투자비',
    highlightKeyword: '장비·집기 비용',
    meaningHint: '본사 지정 장비 구매 조건과 시중 가격 대비 과도한 마진 여부를 점검합니다.',
  },
  pos_cost_confirmed: {
    theme: 'storefront',
    focusLabel: 'POS 및 결제 시스템',
    highlightKeyword: 'POS 시스템 비용',
    meaningHint: '초기 설치비 외에 월 유지비와 약정 해지 위약금이 있는지 확인합니다.',
  },
  royalty_confirmed: {
    theme: 'contract',
    focusLabel: '계약서 로열티 확정',
    highlightKeyword: '로열티',
    meaningHint: '매출 대비 수수료 또는 월 정액이 손익분기 매출에 직접 영향을 줍니다.',
  },
  ad_fee_confirmed: {
    theme: 'sales',
    focusLabel: '광고 및 판촉 분담금',
    highlightKeyword: '광고분담금',
    meaningHint: '본사 집행 광고비를 가맹점이 얼마나 부담하는지 고정 지출로 반영합니다.',
  },
  monthly_rent_estimated: {
    theme: 'interior',
    focusLabel: '임차료 고정비',
    highlightKeyword: '임차료(월세)',
    meaningHint: '매출이 줄어도 매달 나가는 가장 큰 고정비로, 상권 대비 적정선을 봅니다.',
  },
  monthly_labor_cost: {
    theme: 'storefront',
    focusLabel: '월 인건비 추정',
    highlightKeyword: '월 인건비',
    meaningHint: '주휴수당과 4대보험을 포함한 실제 인건비가 순수익 여력을 좌우합니다.',
  },
  monthly_material_cost_pct: {
    theme: 'sales',
    focusLabel: '원재료 원가율 확인',
    highlightKeyword: '원재료비 비율',
    meaningHint: '업종 평균 대비 본사 납품 원가율이 지나치게 높지 않은지 점검합니다.',
  },
  material_cost_pct_value: {
    theme: 'sales',
    focusLabel: '수익성 핵심 원가율',
    highlightKeyword: '몇 %',
    meaningHint: '원가율이 5%만 높아도 월 순수익이 크게 줄어들 수 있습니다.',
  },
  initial_operating_fund: {
    theme: 'capital',
    focusLabel: '초기 적자 버퍼',
    highlightKeyword: '초기 운영자금',
    meaningHint: '오픈 후 자리 잡는 3~6개월 동안 버틸 수 있는 운전자금 여유를 계산합니다.',
  },
  required_purchase_exists: {
    theme: 'verification',
    focusLabel: '필수 구매 품목 통제',
    highlightKeyword: '필수 구매 품목',
    meaningHint: '차액가맹금(필수 물품 마진) 비중이 높으면 실제 수익성이 낮아질 수 있습니다.',
  },
  margin_disclosure_checked: {
    theme: 'verification',
    focusLabel: '물류 차액가맹금 점검',
    highlightKeyword: '물류 마진(차액가맹금)',
    meaningHint: '로열티가 없어도 필수 물류 마진이 높으면 실질 원가율이 올라 순수익이 줄어듭니다.',
  },

  // STEP 5: 매출/수익 확인
  disclosure_avg_sales: {
    theme: 'sales',
    focusLabel: '공식 평균 매출',
    highlightKeyword: '평균 매출',
    meaningHint: '공정위 등록 정보공개서 수치는 본사 상담 수치보다 가장 객관적인 기준입니다.',
  },
  sales_calculation_period: {
    theme: 'verification',
    focusLabel: '매출 기준 연도',
    highlightKeyword: '어느 기간',
    meaningHint: '오래된 과거 연도나 일시적 호황기 수치인지 최신성을 확인합니다.',
  },
  sales_store_count: {
    theme: 'sales',
    focusLabel: '산정 표본 매장 수',
    highlightKeyword: '매장 수',
    meaningHint: '매장 수가 너무 적거나 신규 출점만 많으면 평균 매출 신뢰도가 떨어집니다.',
  },
  sales_pitch_vs_disclosure: {
    theme: 'verification',
    focusLabel: '설명과 서류 괴리',
    highlightKeyword: '차이가 있나요',
    meaningHint: '상담에서 들은 예상 매출과 정보공개서 평균 사이에 차이가 있다면 근거를 물어야 합니다.',
  },
  sales_estimate_received: {
    theme: 'contract',
    focusLabel: '서면 산정서 수령',
    highlightKeyword: '예상매출액 산정서',
    meaningHint: '법적 분쟁 시 구두 설명이 아닌 서면 예상매출액 산정서가 증거가 됩니다.',
  },
  top_store_concentration: {
    theme: 'sales',
    focusLabel: '상위 매장 편중 확인',
    highlightKeyword: '편중되어 있는지',
    meaningHint: '일부 대형 매장 매출이 전체 평균을 끌어올리는 착시가 있는지 점검합니다.',
  },
  delivery_fee_profitability: {
    theme: 'sales',
    focusLabel: '배달 실마진 검증',
    highlightKeyword: '실제 배달 순마진',
    meaningHint: '배달앱 중개수수료와 점주 부담 배달비를 뺀 건당 실수익 구조를 점검합니다.',
  },

  // STEP 6: 계약조건 확인
  contract_term: {
    theme: 'contract',
    focusLabel: '최초 계약 기간',
    highlightKeyword: '계약 기간',
    meaningHint: '투자금 회수 기간보다 계약 기간이 짧지 않은지, 10년 갱신요구권 기준과 봅니다.',
  },
  renewal_conditions: {
    theme: 'contract',
    focusLabel: '갱신 및 재계약 조건',
    highlightKeyword: '재계약(갱신) 조건',
    meaningHint: '재계약 시 추가 가맹비나 불리한 조건 변경 조항이 있는지 확인합니다.',
  },
  early_termination: {
    theme: 'contract',
    focusLabel: '중도해지 가능 여부',
    highlightKeyword: '중도에 해지',
    meaningHint: '운영이 어려워 접어야 할 때 합의 해지 또는 폐업 절차가 가능한지 확인합니다.',
  },
  early_termination_penalty: {
    theme: 'contract',
    focusLabel: '중도해지 위약금',
    highlightKeyword: '위약금 조건',
    meaningHint: '잔여기간 로열티 배상 등 과도한 위약금 조항은 가장 빈번한 분쟁 원인입니다.',
  },
  territory_in_contract: {
    theme: 'interior',
    focusLabel: '계약서 영업지역 보호',
    highlightKeyword: '계약서에 명시',
    meaningHint: '인근 동일 브랜드 추가 출점을 막아주는 반경 및 상권 보호 조항 유무를 확인합니다.',
  },
  remodeling_obligation: {
    theme: 'interior',
    focusLabel: '점포 리뉴얼 의무',
    highlightKeyword: '리뉴얼 의무',
    meaningHint: '일정 기간마다 강제 인테리어 리모델링 비용이 발생하는지 확인합니다.',
  },
  non_compete_clause: {
    theme: 'contract',
    focusLabel: '경업금지 조항',
    highlightKeyword: '경업금지',
    meaningHint: '폐업이나 계약 종료 후 동종 업종 창업을 제한하는 기간과 범위가 과도한지 봅니다.',
  },
  transfer_restriction: {
    theme: 'contract',
    focusLabel: '양도 및 양수 제한',
    highlightKeyword: '양도(팔기)',
    meaningHint: '매장을 타인에게 매각할 때 본사 승인 조건이나 양도 수수료가 있는지 확인합니다.',
  },
  promo_cost_sharing: {
    theme: 'contract',
    focusLabel: '할인·쿠폰 비용 분담',
    highlightKeyword: '몇 대 몇으로 분담',
    meaningHint: '판촉 행사나 모바일 쿠폰 비용을 점주가 과도하게 떠안는 조항인지 확인합니다.',
  },

  // STEP 7: 본사/가맹점 확인
  direct_store_exists: {
    theme: 'storefront',
    focusLabel: '본사 직영점 운영',
    highlightKeyword: '직영점',
    meaningHint: '본사가 직영점을 직접 운영해 본 경험과 수익성 검증 모델이 있는지 봅니다.',
  },
  total_store_count: {
    theme: 'storefront',
    focusLabel: '브랜드 운영 규모',
    highlightKeyword: '전국 가맹점 수',
    meaningHint: '전체 매장 수 규모는 물류 안정성과 브랜드 존속력을 가늠하는 지표입니다.',
  },
  new_stores_last_year: {
    theme: 'sales',
    focusLabel: '최근 신규 출점 수',
    highlightKeyword: '새로 개점한',
    meaningHint: '단기간 급팽창 브랜드인지, 안정적 성장 브랜드인지 개점 추이로 판단합니다.',
  },
  closed_stores_last_year: {
    theme: 'verification',
    focusLabel: '폐점 수 및 폐점률',
    highlightKeyword: '폐점한 가맹점 수',
    meaningHint: '개점 수만큼 폐점이 많다면 실질 수익성이나 상권 포화 신호일 수 있습니다.',
  },
  hq_financial_checked: {
    theme: 'verification',
    focusLabel: '본사 재무 건전성',
    highlightKeyword: '재무 상태',
    meaningHint: '가맹본부의 부채비율과 영업이익은 향후 물류와 지원 지속 가능성과 직결됩니다.',
  },
  supervisor_system: {
    theme: 'consultation',
    focusLabel: '본사 사후 관리',
    highlightKeyword: '슈퍼바이저',
    meaningHint: '오픈 후 매출 관리와 운영 문제를 함께 해결할 전담 슈퍼바이저 유무를 봅니다.',
  },
  actual_owner_contacted: {
    theme: 'storefront',
    focusLabel: '현직 점주 교차 검증',
    highlightKeyword: '실제 가맹점주',
    meaningHint: '본사 설명과 실제 현장 체감의 차이를 가장 정확히 알 수 있는 실사 단계입니다.',
  },
  owner_actual_sales: {
    theme: 'sales',
    focusLabel: '점주 체감 실제 매출',
    highlightKeyword: '실제 월 매출',
    meaningHint: '정보공개서 수치와 현직 점주의 실제 월 매출이 부합하는지 대조합니다.',
  },
  owner_actual_cost_rate: {
    theme: 'sales',
    focusLabel: '점주 체감 실제 원가',
    highlightKeyword: '실제 원가율',
    meaningHint: '폐기, 부자재, 수수료까지 포함한 현장 체감 원가율을 확인합니다.',
  },
  owner_hq_support_satisfaction: {
    theme: 'consultation',
    focusLabel: '본사 지원 만족도',
    highlightKeyword: '본사 지원',
    meaningHint: '오픈 전 약속했던 마케팅과 물류 지원이 오픈 후에도 지켜지는지 봅니다.',
  },
  owner_hq_dispute: {
    theme: 'verification',
    focusLabel: '분쟁 및 괴리 여부',
    highlightKeyword: '분쟁이 있었거나',
    meaningHint: '기존 점주들이 겪은 본사와의 갈등 요인이 계약 전에 드러나지 않은 리스크입니다.',
  },
}

const STEP_FALLBACK_THEME: Record<number, VisualThemeKey> = {
  1: 'capital',
  3: 'consultation',
  4: 'interior',
  5: 'sales',
  6: 'contract',
  7: 'storefront',
}

export function getQuestionVisual(questionKey: string, stepNumber: number): QuestionVisualMeta {
  const mapped = QUESTION_VISUAL_MAP[questionKey]
  if (mapped) {
    const asset = THEME_ASSETS[mapped.theme]
    return {
      image: asset.image,
      alt: asset.alt,
      theme: mapped.theme,
      focusLabel: mapped.focusLabel,
      highlightKeyword: mapped.highlightKeyword,
      meaningHint: mapped.meaningHint,
    }
  }

  const fallbackTheme = STEP_FALLBACK_THEME[stepNumber] ?? 'verification'
  const asset = THEME_ASSETS[fallbackTheme]
  return {
    image: asset.image,
    alt: asset.alt,
    theme: fallbackTheme,
    focusLabel: '계약 실사 점검',
    highlightKeyword: '',
    meaningHint: '입력한 답변은 계약 전 미확인 항목과 리스크를 계산하는 데 반영됩니다.',
  }
}
