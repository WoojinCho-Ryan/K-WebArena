import Link from 'next/link'

export const dynamic = 'force-dynamic'

const SECTIONS: Array<{
  title: string
  items: Array<{ href: string; label: string }>
}> = [
  {
    title: '민원서비스',
    items: [
      { href: '/minwon', label: '민원서비스 메인' },
      { href: '/minwon/resident-copy', label: '주민등록표 등본·초본' },
      { href: '/minwon/family-relation', label: '가족관계증명서' },
      { href: '/minwon/income-cert', label: '소득금액증명' },
      { href: '/minwon/health-insurance', label: '건강보험 자격확인서' },
      { href: '/minwon/driving-record', label: '운전경력증명서' },
      { href: '/minwon/local-tax-cert', label: '지방세 납세증명서' },
      { href: '/minwon/passport', label: '여권 발급' },
      { href: '/minwon/move-in', label: '전입신고' },
      { href: '/minwon/birth', label: '출생신고' },
      { href: '/minwon/marriage', label: '혼인신고' },
    ],
  },
  {
    title: '보조금·생활지원',
    items: [
      { href: '/bojo24', label: '보조금24 맞춤안내' },
      { href: '/bojo24/result', label: '맞춤안내 결과' },
    ],
  },
  {
    title: '확인·검색',
    items: [
      { href: '/search', label: '통합검색' },
      { href: '/verify', label: '발급문서 진위확인' },
    ],
  },
  {
    title: '회원·마이페이지',
    items: [
      { href: '/auth', label: '로그인' },
      { href: '/mypage', label: '마이페이지' },
    ],
  },
  {
    title: '고객지원',
    items: [
      { href: '/notice', label: '공지사항' },
      { href: '/faq', label: '자주 묻는 질문' },
      { href: '/guide', label: '이용방법' },
      { href: '/chatbot', label: '챗봇 상담' },
    ],
  },
]

export default function SitemapPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="sitemap-page">
      <nav className="text-[12px] text-gov-subtle mb-2">사이트맵</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">사이트맵</h1>
      <div className="grid grid-cols-2 gap-6">
        {SECTIONS.map((s) => (
          <section
            key={s.title}
            className="border border-gov-line"
            data-testid={`sitemap-section-${s.title}`}
          >
            <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
              {s.title}
            </div>
            <ul className="px-4 py-3 space-y-1.5 text-sm">
              {s.items.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    className="text-gov-ink hover:text-gov hover:underline"
                  >
                    · {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
