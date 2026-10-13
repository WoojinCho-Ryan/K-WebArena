import Link from 'next/link'
import { getStore } from '@/lib/store'
import { getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function ResidentCopyInfoPage() {
  const store = getStore()
  const persona = getActivePersona()

  const startHref = store.authed
    ? '/minwon/resident-copy/apply'
    : '/auth?returnTo=/minwon/resident-copy/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="resident-copy-info">
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 자주찾는 민원 &gt; 주민등록표 등본·초본
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">
        주민등록표 등본·초본 발급
      </h1>

      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
          서비스 안내
        </div>
        <dl className="text-sm">
          <Row label="신청자격">
            본인 또는 세대원 (대리신청은 방문 발급으로만 가능)
          </Row>
          <Row label="수수료">인터넷 발급 무료</Row>
          <Row label="처리기간">즉시 발급</Row>
          <Row label="구비서류">
            본인확인 (간편인증 또는 공동·금융인증서)
          </Row>
          <Row label="발급방법">
            온라인 출력(본인 PC/모바일), 전자문서지갑 발송
          </Row>
        </dl>
      </section>

      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
          신청인 정보
        </div>
        <div className="px-4 py-3 text-sm">
          현재 로그인 페르소나의 주민등록상 주소가 기본값으로 사용됩니다.
          <div className="mt-2 text-gov-ink">
            <b>{persona.name}</b> · {persona.address.sido}{' '}
            {persona.address.sigungu} {persona.address.road}{' '}
            {persona.address.detail}
          </div>
        </div>
      </section>

      <div className="mt-6 flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">
          취소
        </Link>
        <Link
          href={startHref}
          className="gov-btn-primary"
          data-testid="btn-start-apply"
        >
          발급하기
        </Link>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex border-b border-gov-line last:border-b-0">
      <dt className="w-[140px] shrink-0 bg-[#FAFBFD] border-r border-gov-line px-4 py-2 font-medium">
        {label}
      </dt>
      <dd className="flex-1 px-4 py-2">{children}</dd>
    </div>
  )
}
