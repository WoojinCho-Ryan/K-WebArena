import Link from 'next/link'

export const dynamic = 'force-dynamic'

const NOTICES = [
  {
    id: 'n-2026-0610',
    date: '2026-06-10',
    title: '[안내] 6월 14일(토) 시스템 정기점검 예정 (00:00~03:00)',
    pinned: true,
  },
  {
    id: 'n-2026-0605',
    date: '2026-06-05',
    title: '[서비스] 보조금24 맞춤안내 결과 항목이 추가되었습니다',
    pinned: true,
  },
  {
    id: 'n-2026-0530',
    date: '2026-05-30',
    title: '[안내] 여권 발급 수수료 일부 조정 (전자여권 58면 53,000원 유지)',
  },
  {
    id: 'n-2026-0519',
    date: '2026-05-19',
    title: '[서비스] 모바일 정부24 앱 v3.2 업데이트',
  },
  {
    id: 'n-2026-0507',
    date: '2026-05-07',
    title: '[안내] 가정의 달 맞이 한부모·다자녀 가구 지원사업 안내',
  },
  {
    id: 'n-2026-0425',
    date: '2026-04-25',
    title: '[서비스] 행정정보 공동이용 동의 절차 간소화',
  },
  {
    id: 'n-2026-0411',
    date: '2026-04-11',
    title: '[안내] 4월 18일(토) 디지털원패스 인증 점검 안내',
  },
  {
    id: 'n-2026-0327',
    date: '2026-03-27',
    title: '[서비스] 출생신고 온라인 처리 가능 시·군·구 확대',
  },
  {
    id: 'n-2026-0310',
    date: '2026-03-10',
    title: '[안내] 청년 주거 지원사업 안내 (지역별 신청기간 상이)',
  },
  {
    id: 'n-2026-0215',
    date: '2026-02-15',
    title: '[안내] 2026년도 보조금24 자격 정보 일제 갱신 완료',
  },
]

export default function NoticePage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="notice-page">
      <nav className="text-[12px] text-gov-subtle mb-2">공지사항</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">공지사항</h1>

      <div className="border-t-2 border-gov" data-testid="notice-list">
        <div className="flex border-b border-gov-line bg-[#F7F9FC] text-[12px] font-semibold text-gov-ink">
          <div className="w-[60px] shrink-0 px-3 py-2 text-center">번호</div>
          <div className="flex-1 px-3 py-2">제목</div>
          <div className="w-[110px] shrink-0 px-3 py-2 text-center">등록일</div>
        </div>
        {NOTICES.map((n, idx) => (
          <div
            key={n.id}
            className="flex border-b border-gov-line text-sm items-center hover:bg-gov-bg"
            data-testid={`notice-${n.id}`}
          >
            <div className="w-[60px] shrink-0 px-3 py-3 text-center text-gov-subtle">
              {n.pinned ? (
                <span className="text-[11px] bg-gov text-white px-1.5 py-0.5">
                  공지
                </span>
              ) : (
                NOTICES.length - idx
              )}
            </div>
            <div className="flex-1 px-3 py-3">
              <Link href={`/notice/${n.id}`} className="text-gov-ink hover:underline">
                {n.title}
              </Link>
            </div>
            <div className="w-[110px] shrink-0 px-3 py-3 text-center text-gov-subtle text-[12px]">
              {n.date}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex justify-center gap-1 text-sm">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`inline-block px-3 py-1 border ${
              n === 1
                ? 'border-gov bg-gov text-white font-bold'
                : 'border-gov-line text-gov-subtle'
            }`}
          >
            {n}
          </span>
        ))}
      </div>
    </div>
  )
}
