import Link from 'next/link'

export const dynamic = 'force-dynamic'

const IMPLEMENTED = [
  { label: '주민등록표 등본(초본)', href: '/minwon/resident-copy', tag: '발급' },
  { label: '가족관계증명서', href: '/minwon/family-relation', tag: '발급' },
  { label: '소득금액증명', href: '/minwon/income-cert', tag: '발급' },
  { label: '건강보험 자격확인서', href: '/minwon/health-insurance', tag: '발급' },
  { label: '운전경력증명서', href: '/minwon/driving-record', tag: '발급' },
  { label: '지방세 납세증명서', href: '/minwon/local-tax-cert', tag: '발급' },
  { label: '여권 발급', href: '/minwon/passport', tag: '신청' },
  { label: '전입신고', href: '/minwon/move-in', tag: '신고' },
  { label: '출생신고', href: '/minwon/birth', tag: '신고' },
  { label: '혼인신고', href: '/minwon/marriage', tag: '신고' },
  { label: '보조금24 맞춤안내', href: '/bojo24', tag: '보조금' },
  { label: '통합검색', href: '/search', tag: '검색' },
  { label: '사실/진위확인', href: '/verify', tag: '확인' },
]

const POPULAR_KEYWORDS = [
  '주민등록등본',
  '청년월세',
  '전입신고',
  '여권 발급',
  '가족관계증명서',
  '국민행복카드',
  '기초연금',
  '국가장학금',
]

const POPULAR_BOJO = [
  {
    href: '/bojo24/svc/svc_seoul_youth_rent',
    title: '서울 청년월세 한시 특별지원',
    desc: '만 19~34세 청년 1인가구, 월 최대 20만원',
    org: '서울특별시',
  },
  {
    href: '/bojo24/svc/svc_basic_pension',
    title: '기초연금',
    desc: '만 65세 이상 소득하위 70% 노인 대상',
    org: '보건복지부',
  },
  {
    href: '/bojo24/svc/svc_multichild_care_allowance',
    title: '다자녀가구 양육수당',
    desc: '3자녀 이상 가구 자녀 양육비 지원',
    org: '보건복지부',
  },
  {
    href: '/bojo24/svc/svc_energy_voucher',
    title: '에너지바우처',
    desc: '취약계층 전기·도시가스 비용 지원',
    org: '산업통상자원부',
  },
]

const HOME_NOTICES = [
  { date: '2026-06-10', title: '6월 14일(토) 시스템 정기점검 안내 (00:00~03:00)' },
  { date: '2026-06-05', title: '보조금24 맞춤안내 결과 항목이 추가되었습니다' },
  { date: '2026-05-30', title: '여권 발급 수수료 안내 (전자여권 58면 53,000원)' },
  { date: '2026-05-19', title: '모바일 정부24 앱 v3.2 업데이트' },
]

const NEW_SERVICES = [
  { date: '2026-06-01', title: '출생신고 온라인 처리 가능 시·군·구 확대' },
  { date: '2026-05-15', title: '한부모가족 아동양육비 신청 절차 간소화' },
  { date: '2026-05-02', title: '가족관계증명서 모바일 출력 지원' },
  { date: '2026-04-20', title: '평생교육 바우처 자격 자동 확인 시작' },
]

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8" data-testid="portal-home">
      {/* 히어로 + 검색 */}
      <section className="bg-gov text-white rounded-sm p-8 mb-6">
        <h1 className="text-2xl font-bold mb-2">
          정부24에서 1만 7천여 종의 민원서비스를 한 번에
        </h1>
        <p className="text-white/85 text-sm mb-5">
          행정·민원 서비스부터 보조금·정책 정보까지, 한 번의 로그인으로
          이용하세요.
        </p>
        <form action="/search" className="flex max-w-[640px] bg-white">
          <input
            type="text"
            name="q"
            placeholder="예) 주민등록등본, 청년월세, 전입신고"
            className="flex-1 px-4 py-2.5 text-gov-ink outline-none"
            data-testid="hero-search-input"
          />
          <button
            type="submit"
            className="bg-gov-dark text-white px-6 font-semibold"
            data-testid="hero-search-submit"
          >
            검색
          </button>
        </form>
        <div
          className="mt-3 text-[12px] text-white/90 flex flex-wrap gap-x-3 gap-y-1 items-center"
          data-testid="popular-keywords"
        >
          <span className="text-white/70">인기 검색어</span>
          {POPULAR_KEYWORDS.map((k) => (
            <Link
              key={k}
              href={`/search?q=${encodeURIComponent(k)}`}
              className="hover:underline"
              data-testid={`kw-${k}`}
            >
              {k}
            </Link>
          ))}
        </div>
      </section>

      {/* 자주찾는 민원·서비스 */}
      <section className="mb-8">
        <h2 className="gov-section">자주찾는 민원·서비스</h2>
        <ul
          className="grid grid-cols-4 gap-2 mt-3"
          data-testid="service-list"
        >
          {IMPLEMENTED.map((f) => (
            <li key={f.href}>
              <Link
                href={f.href}
                className="block border border-gov bg-white rounded-sm px-3 py-3 text-sm hover:bg-gov-bg"
                data-testid={`svc-${f.href.split('/').filter(Boolean).pop()}`}
              >
                <span className="text-[11px] text-gov font-semibold block mb-0.5">
                  {f.tag}
                </span>
                <span className="font-medium text-gov-ink">{f.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 인기 보조금 */}
      <section className="mb-8">
        <h2 className="gov-section">인기 보조금·생활지원</h2>
        <ul className="grid grid-cols-4 gap-3 mt-3" data-testid="popular-bojo">
          {POPULAR_BOJO.map((b) => (
            <li key={b.href}>
              <Link
                href={b.href}
                className="block border border-gov-line bg-white p-4 h-full hover:border-gov"
                data-testid={`popular-bojo-${b.href.split('/').pop()}`}
              >
                <div className="text-[11px] text-gov bg-gov-bg border border-gov-line px-2 py-0.5 inline-block mb-2">
                  {b.org}
                </div>
                <div className="font-semibold text-gov-ink text-[14px] mb-1">
                  {b.title}
                </div>
                <div className="text-[12px] text-gov-subtle">{b.desc}</div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 공지사항 + 새로운 서비스 */}
      <section className="grid grid-cols-2 gap-6 mb-8">
        <NoticeBlock title="공지사항" href="/notice" items={HOME_NOTICES} testId="home-notices" />
        <NoticeBlock
          title="새로운 서비스"
          href="/notice"
          items={NEW_SERVICES}
          testId="home-new-services"
        />
      </section>

      {/* 모바일 앱 배너 */}
      <section
        className="border border-gov-line bg-[#F7F9FC] p-5 flex items-center justify-between"
        data-testid="mobile-app-banner"
      >
        <div>
          <div className="text-gov font-semibold text-sm mb-1">
            모바일 정부24
          </div>
          <div className="text-gov-ink font-bold text-lg mb-1">
            언제 어디서나, 손 안의 정부24
          </div>
          <div className="text-sm text-gov-subtle">
            스마트폰 앱에서도 동일한 민원·보조금·진위확인 서비스를 이용하실 수
            있습니다.
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <span className="border border-gov-line bg-white px-3 py-2 text-[12px] text-gov-ink">
            App Store
          </span>
          <span className="border border-gov-line bg-white px-3 py-2 text-[12px] text-gov-ink">
            Google Play
          </span>
        </div>
      </section>
    </div>
  )
}

function NoticeBlock({
  title,
  href,
  items,
  testId,
}: {
  title: string
  href: string
  items: Array<{ date: string; title: string }>
  testId: string
}) {
  return (
    <div className="border border-gov-line" data-testid={testId}>
      <div className="flex items-center justify-between border-b border-gov-line px-4 py-2.5 bg-[#F7F9FC]">
        <div className="font-semibold text-gov-ink">{title}</div>
        <Link href={href} className="text-[12px] text-gov-subtle hover:text-gov">
          더보기 +
        </Link>
      </div>
      <ul className="text-sm">
        {items.map((n, i) => (
          <li
            key={i}
            className="flex items-center border-b border-gov-line last:border-b-0 px-4 py-2.5 hover:bg-gov-bg"
          >
            <Link
              href={href}
              className="flex-1 truncate text-gov-ink hover:text-gov"
            >
              {n.title}
            </Link>
            <span className="text-[12px] text-gov-subtle shrink-0 ml-3">
              {n.date}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
