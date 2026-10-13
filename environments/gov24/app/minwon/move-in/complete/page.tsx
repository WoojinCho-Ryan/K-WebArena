import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { MoveInPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function MoveInCompletePage() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'move_in')

  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">전입신고 내역이 없습니다</h1>
        <Link href="/minwon/move-in" className="gov-btn-primary">
          전입신고 작성
        </Link>
      </div>
    )
  }

  const persona = getActivePersona()
  const p = last.payload as MoveInPayload

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="move-in-complete"
      data-gov24-complete="move_in"
      data-gov24-result={JSON.stringify(p)}
    >
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">
          전입신고가 접수되었습니다
        </h1>
        <p className="text-sm text-gov-ink">
          새 주소: ({p.newAddress.zipcode}) {p.newAddress.sido}{' '}
          {p.newAddress.sigungu} {p.newAddress.road} {p.newAddress.detail}
        </p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />

      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          신고 요약
        </div>
        <dl className="text-sm">
          <Row label="신청인">{persona.name}</Row>
          <Row label="전 주소">
            ({p.prevAddress.zipcode}) {p.prevAddress.sido}{' '}
            {p.prevAddress.sigungu} {p.prevAddress.road} {p.prevAddress.detail}
          </Row>
          <Row label="새 주소">
            ({p.newAddress.zipcode}) {p.newAddress.sido} {p.newAddress.sigungu}{' '}
            {p.newAddress.road} {p.newAddress.detail}
          </Row>
          <Row label="이전 세대원">{p.transferringMembers.join(', ')}</Row>
          <Row label="세대 구성">
            {p.세대구성 === '세대주'
              ? '세대주가 됨'
              : `편입 — 세대주 ${p.편입세대주성명}, 관계 ${p.세대주관계}`}
          </Row>
          <Row label="부가 신청">
            {[
              p.부가신청.우편물주소이전 && '우편물 주소이전',
              p.부가신청.초등학교배정정보 && '초등학교 배정 정보',
              p.부가신청.요금감면일괄 && '요금감면 일괄',
            ]
              .filter(Boolean)
              .join(', ') || '없음'}
          </Row>
          <Row label="접수일시">{last.ts}</Row>
        </dl>
      </section>

      <div className="flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">
          정부24 홈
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
