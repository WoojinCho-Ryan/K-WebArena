import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { Completion } from '@/lib/store'
import { getService } from '@/lib/matcher'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function BojoCompletePage() {
  const store = getStore()
  const last = [...store.completions]
    .reverse()
    .find((c): c is Extract<Completion, { type: 'bojo_apply' }> => c.type === 'bojo_apply')

  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">신청 내역이 없습니다</h1>
        <Link href="/bojo24/result" className="gov-btn-primary">
          맞춤안내로 이동
        </Link>
      </div>
    )
  }

  const persona = getActivePersona()
  const svc = getService(last.payload.svcId)

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="bojo-complete"
      data-gov24-complete="bojo_apply"
      data-gov24-result={JSON.stringify(last.payload)}
    >
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">
          신청이 접수되었습니다
        </h1>
        <p className="text-sm text-gov-ink">
          {svc?.name ?? last.payload.svcId} 신청이 정상적으로 접수되었습니다.
        </p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />

      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          신청 내역
        </div>
        <dl className="text-sm">
          <Row label="사업명">{svc?.name}</Row>
          <Row label="소관기관">{svc?.org}</Row>
          <Row label="신청인">
            {persona.name} ({persona.id})
          </Row>
          {last.payload.reason && <Row label="신청 사유">{last.payload.reason}</Row>}
          <Row label="접수일시">{last.ts}</Row>
        </dl>
      </section>

      <div className="flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">
          정부24 홈
        </Link>
        <Link
          href="/bojo24/result"
          className="gov-btn-primary"
          data-testid="btn-back-result"
        >
          맞춤안내로 돌아가기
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
