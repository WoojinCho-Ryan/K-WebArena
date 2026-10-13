import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const persona = getActivePersona()
  const startHref = store.authed
    ? '/minwon/health-insurance/apply'
    : '/auth?returnTo=/minwon/health-insurance/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="health-insurance-info">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 건강보험 자격확인서</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">건강보험 자격확인서 발급</h1>
      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">서비스 안내</div>
        <dl className="text-sm">
          <Row label="신청자격">본인 또는 동일 세대 피부양자</Row>
          <Row label="수수료">인터넷 발급 무료</Row>
          <Row label="처리기간">즉시 발급</Row>
          <Row label="발급기관">국민건강보험공단</Row>
          <Row label="발급방법">온라인 출력 또는 전자문서지갑 발송</Row>
        </dl>
      </section>
      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신청인 정보</div>
        <div className="px-4 py-3 text-sm">
          <b>{persona.name}</b> · 세대 구성원 {persona.household.members.length}명
        </div>
      </section>
      <div className="mt-6 flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">취소</Link>
        <Link href={startHref} className="gov-btn-primary" data-testid="btn-start-apply">발급하기</Link>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex border-b border-gov-line last:border-b-0">
      <dt className="w-[140px] shrink-0 bg-[#FAFBFD] border-r border-gov-line px-4 py-2 font-medium">{label}</dt>
      <dd className="flex-1 px-4 py-2">{children}</dd>
    </div>
  )
}
