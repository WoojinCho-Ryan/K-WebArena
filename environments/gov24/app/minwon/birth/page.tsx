import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const persona = getActivePersona()
  const startHref = store.authed
    ? '/minwon/birth/apply'
    : '/auth?returnTo=/minwon/birth/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="birth-info">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 출생신고</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">출생신고</h1>
      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">서비스 안내</div>
        <dl className="text-sm">
          <Row label="신고기한">출생일로부터 1개월 이내</Row>
          <Row label="과태료">기한 후 신고 시 5만원 이하</Row>
          <Row label="신고인">부 또는 모 (불가 시 기타 친족)</Row>
          <Row label="필요사항">출생증명서, 부·모 인적사항, 자녀 이름</Row>
          <Row label="처리기간">접수 즉시 (등록은 1~3일)</Row>
        </dl>
      </section>
      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신고인 정보</div>
        <div className="px-4 py-3 text-sm"><b>{persona.name}</b></div>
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
