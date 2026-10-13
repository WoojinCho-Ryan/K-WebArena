import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const persona = getActivePersona()
  const startHref = store.authed
    ? '/minwon/driving-record/apply'
    : '/auth?returnTo=/minwon/driving-record/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="driving-record-info">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 운전경력증명서</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">운전경력증명서 발급</h1>
      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">서비스 안내</div>
        <dl className="text-sm">
          <Row label="신청자격">운전면허 보유자 본인</Row>
          <Row label="수수료">인터넷 발급 무료</Row>
          <Row label="처리기간">즉시 발급</Row>
          <Row label="발급기관">도로교통공단</Row>
          <Row label="언어">국문 / 영문 (해외 보험·비자용)</Row>
        </dl>
      </section>
      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신청인 정보</div>
        <div className="px-4 py-3 text-sm"><b>{persona.name}</b></div>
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
