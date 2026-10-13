// 우편번호 검색 더미. 결정성을 위해 고정 셋.
export type SampleAddress = {
  zipcode: string
  sido: string
  sigungu: string
  road: string
}

export const SAMPLE_ADDRESSES: SampleAddress[] = [
  {
    zipcode: '03143',
    sido: '서울특별시',
    sigungu: '종로구',
    road: '사직로 14',
  },
  {
    zipcode: '06236',
    sido: '서울특별시',
    sigungu: '강남구',
    road: '테헤란로 521',
  },
  {
    zipcode: '04524',
    sido: '서울특별시',
    sigungu: '중구',
    road: '세종대로 110',
  },
  {
    zipcode: '13494',
    sido: '경기도',
    sigungu: '성남시 분당구',
    road: '판교로 235',
  },
  {
    zipcode: '16229',
    sido: '경기도',
    sigungu: '수원시 영통구',
    road: '월드컵로 206',
  },
  {
    zipcode: '21999',
    sido: '인천광역시',
    sigungu: '연수구',
    road: '송도과학로 32',
  },
  {
    zipcode: '34047',
    sido: '대전광역시',
    sigungu: '유성구',
    road: '대학로 99',
  },
  {
    zipcode: '48058',
    sido: '부산광역시',
    sigungu: '해운대구',
    road: '해운대해변로 264',
  },
  {
    zipcode: '41940',
    sido: '대구광역시',
    sigungu: '중구',
    road: '동덕로 130',
  },
  {
    zipcode: '61011',
    sido: '광주광역시',
    sigungu: '북구',
    road: '용봉로 77',
  },
]
