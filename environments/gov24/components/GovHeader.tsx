import Link from 'next/link'
import { getStore } from '@/lib/store'
import { getPersona } from '@/lib/personas'

export const dynamic = 'force-dynamic'

export default function GovHeader() {
  const store = getStore()
  const persona = store.authed ? getPersona(store.activePersona) : undefined

  return (
    <header className="border-b border-gov-line" data-testid="gov-header">
      {/* 상단 유틸 바 */}
      <div className="bg-[#F7F9FC] text-[12px] text-gov-subtle">
        <div className="mx-auto max-w-[1180px] flex items-center justify-between gap-3 px-4 py-1.5">
          <ul className="flex items-center gap-3">
            <UtilLink href="/guide">이용방법</UtilLink>
            <UtilLink href="/notice">공지사항</UtilLink>
            <UtilLink href="/faq">FAQ</UtilLink>
            <UtilLink href="/sitemap">사이트맵</UtilLink>
            <UtilLink href="/chatbot">챗봇상담</UtilLink>
          </ul>
          <div className="flex items-center gap-3">
          {persona ? (
            <>
              <span data-testid="active-persona">
                <b className="text-gov-ink">{persona.name}</b>님 로그인
              </span>
              <form
                action="/api/auth/logout"
                method="POST"
                className="inline"
              >
                <button
                  type="submit"
                  className="hover:underline text-inherit bg-transparent border-0 p-0 cursor-pointer"
                  data-testid="header-logout"
                >
                  로그아웃
                </button>
              </form>
              <Link href="/mypage" className="hover:underline">
                마이페이지
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/auth"
                data-testid="header-login"
                className="hover:underline"
              >
                로그인
              </Link>
              <Link href="/auth" className="hover:underline">
                회원가입
              </Link>
            </>
          )}
          </div>
        </div>
      </div>

      {/* 메인 헤더 */}
      <div className="mx-auto max-w-[1180px] flex items-center gap-8 px-4 py-4">
        <Link
          href="/"
          className="text-2xl font-extrabold text-gov tracking-tight"
          data-testid="gov-wordmark"
        >
          정부<span className="text-gov-ink">24</span>
        </Link>

        <form action="/search" className="flex-1 max-w-[560px]">
          <div className="flex border-2 border-gov rounded-sm overflow-hidden">
            <input
              type="text"
              name="q"
              placeholder="찾으시는 민원·보조금·서비스를 검색해 보세요"
              className="flex-1 px-3 py-2 text-[14px] outline-none"
              data-testid="header-search-input"
            />
            <button
              type="submit"
              className="bg-gov text-white px-4 font-semibold"
              data-testid="header-search-submit"
              aria-label="검색"
            >
              검색
            </button>
          </div>
        </form>
      </div>

      {/* 메인 네비게이션 */}
      <nav className="bg-white border-t border-gov-line" data-testid="gov-nav">
        <ul className="mx-auto max-w-[1180px] flex px-4">
          <NavItem href="/minwon" label="민원서비스" />
          <NavItem href="/bojo24" label="보조금24" />
          <NavItem href="/policy" label="정책정보" />
          <NavItem href="/org" label="기관정보" />
        </ul>
      </nav>
    </header>
  )
}

function NavItem({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <Link
        href={href}
        className="block px-5 py-3 font-semibold text-gov-ink hover:text-gov"
        data-testid={`nav-${href.replace('/', '')}`}
      >
        {label}
      </Link>
    </li>
  )
}

function UtilLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="hover:text-gov-ink hover:underline">
        {children}
      </Link>
    </li>
  )
}
