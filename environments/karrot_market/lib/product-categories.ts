export const PRODUCT_CATEGORIES = [
  '디지털기기',
  '생활가전',
  '가구/인테리어',
  '유아동',
  '생활/주방',
  '스포츠/레저',
  '여성의류',
  '남성의류',
  '게임/취미',
  '도서/티켓/음반',
  '식물',
  '기타',
] as const

export const PRODUCT_CATEGORIES_WITH_ALL = ['전체', ...PRODUCT_CATEGORIES] as const
