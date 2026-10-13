import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function FamilyRelationInfoPage() {
  const store = getStore()
  const persona = getActivePersona()

  const startHref = store.authed
    ? '/minwon/family-relation/apply'
    : '/auth?returnTo=/minwon/family-relation/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="family-relation-info">
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 가족관계증명서
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">
        가족관계증명서 발급
      </h1>

      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
          서비스 안내
        </div>
        <dl className="text-sm">
          <Row label="신청자격">본인 또는 직계존비속·배우자</Row>
          <Row label="수수료">인터넷 발급 무료</Row>
          <Row label="처리기간">즉시 발급</Row>
          <Row label="발급 종류">
            일반 / 상세 / 특정 — 상세는 과거 가족관계 포함, 특정은 본인·배우자·부모·자녀 중 1인
          </Row>
          <Row label="발급방법">온라인 출력 또는 전자문서지갑 발송</Row>
        </dl>
      </section>

      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
          신청인 정보
        </div>
        <div className="px-4 py-3 text-sm">
          현재 로그인 페르소나의 가족관계가 자동 연계됩니다.
          <div className="mt-2 text-gov-ink">
            <b>{persona.name}</b> · 세대 구성원 {persona.household.members.length}명
          </div>
        </div>
      </section>

      <div className="mt-6 flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">
          취소
        </Link>
        <Link href={startHref} className="gov-btn-primary" data-testid="btn-start-apply">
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
