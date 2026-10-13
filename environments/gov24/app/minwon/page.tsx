import Link from 'next/link'

export const dynamic = 'force-dynamic'

const IMPLEMENTED = [
  {
    href: '/minwon/resident-copy',
    title: '주민등록표 등본·초본 발급',
    desc: '등본/초본 분기 + 옵션 그룹(주민번호 뒷자리, 과거주소, 병역사항 등)',
    org: '행정안전부',
  },
  {
    href: '/minwon/family-relation',
    title: '가족관계증명서 발급',
    desc: '일반·상세·특정 분기, 과거 가족관계 옵션',
    org: '법무부',
  },
  {
    href: '/minwon/income-cert',
    title: '소득금액증명 발급',
    desc: '과세연도·소득종류·사용용도, 합성 금액 표시',
    org: '국세청',
  },
  {
    href: '/minwon/health-insurance',
    title: '건강보험 자격확인서',
    desc: '가입자 선택, 자격 유형(직장/지역/피부양자)',
    org: '국민건강보험공단',
  },
  {
    href: '/minwon/driving-record',
    title: '운전경력증명서',
    desc: '국문/영문, 사용목적(비자/보험/취업/기타)',
    org: '도로교통공단',
  },
  {
    href: '/minwon/local-tax-cert',
    title: '지방세 납세증명서',
    desc: '사용용도, 유효기간 연장 분기',
    org: '지자체',
  },
  {
    href: '/minwon/passport',
    title: '여권 발급 신청',
    desc: '종류·발급구분·면수·유효기간 다중 옵션, 영문이름 prefill',
    org: '외교부',
  },
  {
    href: '/minwon/move-in',
    title: '전입신고',
    desc: '7단계 위저드 (전 주소 → 이전 세대원 → 새 주소 → 세대구성 → 부가신청)',
    org: '행정안전부',
  },
  {
    href: '/minwon/birth',
    title: '출생신고',
    desc: '출생아·부모·신고인 정보 입력',
    org: '법무부',
  },
  {
    href: '/minwon/marriage',
    title: '혼인신고',
    desc: '양 당사자, 증인 2명, 등록기준지',
    org: '법무부',
  },
]

const WIP: Array<{ title: string; org: string }> = []

export default function MinwonHubPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="minwon-page">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-2">민원서비스</h1>
      <p className="text-sm text-gov-subtle mb-6">
        ※ 민원 처리 결과는 신청 후 휴대전화로 안내됩니다.
      </p>

      <h2 className="gov-section">자주찾는 민원</h2>
      <ul className="grid grid-cols-2 gap-3 mt-3" data-testid="minwon-list">
        {IMPLEMENTED.map((m) => (
          <li key={m.href}>
            <Link
              href={m.href}
              className="block border border-gov-line p-4 hover:border-gov bg-white"
              data-testid={`minwon-item-${m.href.split('/').pop()}`}
            >
              <div className="text-[11px] text-gov bg-gov-bg border border-gov-line inline-block px-2 py-0.5 mb-1">
                {m.org}
              </div>
              <div className="font-semibold text-gov-ink">{m.title}</div>
              <div className="text-sm text-gov-subtle mt-1">{m.desc}</div>
            </Link>
          </li>
        ))}
      </ul>

      {WIP.length > 0 && (
        <>
          <h2 className="gov-section">준비중 민원</h2>
          <ul
            className="grid grid-cols-4 gap-2 mt-3 text-sm"
            data-testid="minwon-list-secondary"
          >
            {WIP.map((m) => (
              <li
                key={m.title}
                className="border border-dashed border-gov-line px-3 py-3 text-center text-gov-subtle bg-[#FAFBFD]"
              >
                <div className="font-medium">{m.title}</div>
                <div className="text-[11px] mt-0.5">{m.org} · 준비중</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
