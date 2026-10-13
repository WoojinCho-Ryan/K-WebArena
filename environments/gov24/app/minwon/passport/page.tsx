import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const persona = getActivePersona()
  const startHref = store.authed
    ? '/minwon/passport/apply'
    : '/auth?returnTo=/minwon/passport/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="passport-info">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 여권 발급</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">여권 발급 신청</h1>
      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">서비스 안내</div>
        <dl className="text-sm">
          <Row label="신청자격">대한민국 국민 본인</Row>
          <Row label="수수료">전자여권 58면 53,000원 / 26면 50,000원 / 단수여권 20,000원</Row>
          <Row label="처리기간">전자여권 4영업일, 비전자여권 1영업일</Row>
          <Row label="수령방법">방문 수령 (지정 시군구청)</Row>
          <Row label="구비서류">사진 1매(반명함판), 기존 여권(재발급 시)</Row>
        </dl>
      </section>
      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신청인 정보</div>
        <div className="px-4 py-3 text-sm">
          <b>{persona.name}</b> · {persona.address.sido} {persona.address.sigungu}
        </div>
      </section>
      <div className="mt-6 flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">취소</Link>
        <Link href={startHref} className="gov-btn-primary" data-testid="btn-start-apply">신청하기</Link>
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
