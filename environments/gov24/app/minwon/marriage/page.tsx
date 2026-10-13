import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const persona = getActivePersona()
  const startHref = store.authed
    ? '/minwon/marriage/apply'
    : '/auth?returnTo=/minwon/marriage/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="marriage-info">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 혼인신고</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">혼인신고</h1>
      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">서비스 안내</div>
        <dl className="text-sm">
          <Row label="신고자격">혼인 당사자 양쪽 (성년)</Row>
          <Row label="필요사항">양 당사자 인적사항, 성년 증인 2명의 서명, 등록기준지</Row>
          <Row label="처리기간">접수 즉시 효력 발생 (등록은 1~3일)</Row>
          <Row label="수수료">무료</Row>
        </dl>
      </section>
      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">본인 정보</div>
        <div className="px-4 py-3 text-sm">
          <b>{persona.name}</b> · {persona.address.sido} {persona.address.sigungu}
        </div>
      </section>
      <div className="mt-6 flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">취소</Link>
        <Link href={startHref} className="gov-btn-primary" data-testid="btn-start-apply">신고하기</Link>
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
