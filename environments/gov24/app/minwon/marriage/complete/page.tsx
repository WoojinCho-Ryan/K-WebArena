import Link from 'next/link'
import { getStore } from '@/lib/store'
import type { MarriageRegisterPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'marriage_register')
  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">신고 내역이 없습니다</h1>
        <Link href="/minwon/marriage" className="gov-btn-primary">혼인신고로</Link>
      </div>
    )
  }
  const p = last.payload as MarriageRegisterPayload

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="marriage-complete"
      data-gov24-complete="marriage_register"
      data-gov24-result={JSON.stringify(p)}>
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">혼인신고가 접수되었습니다</h1>
        <p className="text-sm text-gov-ink">{p.본인성명} ↔ {p.배우자성명}</p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />

      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신고 내역</div>
        <table className="w-full text-sm">
          <tbody>
            <Row label="본인">{p.본인성명}</Row>
            <Row label="배우자">{p.배우자성명} ({maskRrn(p.배우자주민번호)})</Row>
            <Row label="증인 1">{p.증인1성명}</Row>
            <Row label="증인 2">{p.증인2성명}</Row>
            <Row label="등록기준지">{p.등록기준지}</Row>
          </tbody>
        </table>
      </section>
      <Link href="/" className="gov-btn-secondary">정부24 홈</Link>
    </div>
  )
}

function maskRrn(rrn: string): string {
  const [front, back] = rrn.split('-')
  if (!back) return rrn
  return `${front}-${back[0]}******`
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr className="border-b border-gov-line">
      <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">{label}</th>
      <td className="p-2">{children}</td>
    </tr>
  )
}
