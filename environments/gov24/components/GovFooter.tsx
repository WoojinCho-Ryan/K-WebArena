import Link from 'next/link'

export default function GovFooter() {
  return (
    <footer
      className="border-t border-gov-line bg-[#F7F9FC] mt-12"
      data-testid="gov-footer"
    >
      {/* 상단 정책 링크 바 */}
      <div className="border-b border-gov-line">
        <ul className="mx-auto max-w-[1180px] flex flex-wrap items-center px-4 py-3 text-[12px] text-gov-ink">
          <FootTopLink href="/guide">이용약관</FootTopLink>
          <FootTopLink href="/guide" strong>
            개인정보처리방침
          </FootTopLink>
          <FootTopLink href="/guide">저작권정책</FootTopLink>
          <FootTopLink href="/guide">정보공개</FootTopLink>
          <FootTopLink href="/guide">영상정보처리기기 운영방침</FootTopLink>
          <FootTopLink href="/sitemap">사이트맵</FootTopLink>
          <FootTopLink href="/guide">RSS</FootTopLink>
        </ul>
      </div>

      {/* 본문 — 4컬럼 */}
      <div className="mx-auto max-w-[1180px] grid grid-cols-[1fr_1fr_1fr_240px] gap-8 px-4 py-8 text-[12px] text-gov-subtle">
        {/* 1. 서비스 소개 */}
        <FootCol title="서비스 소개">
          <FootLink href="/guide">정부24 소개</FootLink>
          <FootLink href="/guide">서비스 이용방법</FootLink>
          <FootLink href="/notice">공지사항</FootLink>
          <FootLink href="/faq">자주묻는 질문</FootLink>
        </FootCol>

        {/* 2. 주요 서비스 */}
        <FootCol title="주요 서비스">
          <FootLink href="/minwon/resident-copy">주민등록표 등본·초본</FootLink>
          <FootLink href="/minwon/move-in">전입신고</FootLink>
          <FootLink href="/bojo24">보조금24</FootLink>
          <FootLink href="/verify">사실/진위확인</FootLink>
        </FootCol>

        {/* 3. 운영기관 / 연락처 */}
        <FootCol title="고객지원">
          <li className="mb-1">
            통합대표전화{' '}
            <span className="text-xl font-extrabold text-gov-ink">
              1588-2188
            </span>
          </li>
          <li className="text-gov-ink leading-relaxed">
            운영시간: 평일 09:00 ~ 18:00
            <br />
            (토·일·공휴일 휴무)
          </li>
          <li className="mt-2 text-gov-ink">
            <Link href="/faq" className="underline">
              상담 안내 →
            </Link>
          </li>
        </FootCol>

        {/* 4. 모바일 앱 안내 */}
        <FootCol title="모바일 정부24">
          <li className="text-gov-ink leading-relaxed mb-2">
            언제 어디서나 손쉽게,
            <br />
            모바일에서도 이용하세요.
          </li>
          <li className="flex gap-1.5">
            <span className="inline-block border border-gov-line bg-white px-2 py-1 text-[11px] text-gov-ink">
              App Store
            </span>
            <span className="inline-block border border-gov-line bg-white px-2 py-1 text-[11px] text-gov-ink">
              Google Play
            </span>
          </li>
        </FootCol>
      </div>

      {/* 하단 정부 워드마크 + 운영기관 */}
      <div className="border-t border-gov-line">
        <div className="mx-auto max-w-[1180px] flex items-start gap-6 px-4 py-5">
          <div className="shrink-0">
            <div className="border border-gov-line bg-white px-3 py-2 text-[11px] font-bold tracking-wider text-gov-ink">
              대한민국 정부
              <br />
              <span className="text-gov">Government of</span>
              <br />
              <span className="text-gov">the Republic of Korea</span>
            </div>
          </div>
          <div className="flex-1 text-[11px] text-gov-subtle leading-relaxed">
            <div className="text-gov-ink font-semibold mb-1">
              운영기관: 행정안전부 (디지털정부국)
            </div>
            <div>
              (우)30109 세종특별자치시 정부2청사로 13 · 사업자등록번호
              110-83-00789 · 통신판매업신고 제2017-세종-0001호
            </div>
            <div className="mt-1">
              본 사이트의 콘텐츠는 별도의 동의 없이 상업적·자동화 수집·재배포할
              수 없습니다.
            </div>
            <div className="mt-2 text-gov-ink">
              © Government of Korea. All rights reserved.
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

function FootCol({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="text-gov-ink font-bold text-[13px] mb-2.5">{title}</div>
      <ul className="space-y-1.5">{children}</ul>
    </div>
  )
}

function FootLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <li>
      <Link href={href} className="hover:text-gov-ink hover:underline">
        {children}
      </Link>
    </li>
  )
}

function FootTopLink({
  href,
  children,
  strong = false,
}: {
  href: string
  children: React.ReactNode
  strong?: boolean
}) {
  return (
    <li className="flex items-center">
      <Link
        href={href}
        className={`px-3 hover:underline ${strong ? 'font-bold text-gov' : ''}`}
      >
        {children}
      </Link>
      <span className="text-gov-line">|</span>
    </li>
  )
}
