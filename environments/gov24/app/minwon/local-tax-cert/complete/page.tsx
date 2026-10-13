import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { LocalTaxCertPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'local_tax_cert')
  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">발급 내역이 없습니다</h1>
        <Link href="/minwon/local-tax-cert" className="gov-btn-primary">발급 신청으로</Link>
      </div>
    )
  }
  const persona = getActivePersona()
  const p = last.payload as LocalTaxCertPayload

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="local-tax-cert-complete"
      data-gov24-complete="local_tax_cert"
      data-gov24-result={JSON.stringify(p)}>
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">발급이 완료되었습니다</h1>
        <p className="text-sm text-gov-ink">지방세 납세증명서가 발급되었습니다.</p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />
      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">발급 문서 미리보기</div>
        <table className="w-full text-sm">
          <tbody>
            <Row label="성명">{persona.name}</Row>
            <Row label="과세지자체">{persona.address.sido} {persona.address.sigungu}</Row>
            <Row label="체납 사실 유무">없음</Row>
            <Row label="사용용도">{p.사용용도}</Row>
            <Row label="유효기간">{p.유효기간연장 ? '연장 (90일)' : '발급일로부터 30일'}</Row>
            {p.유효기간연장 && p.연장사유 && <Row label="연장 사유">{p.연장사유}</Row>}
          </tbody>
        </table>
      </section>
      <Link href="/" className="gov-btn-secondary">정부24 홈</Link>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr className="border-b border-gov-line">
      <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">{label}</th>
      <td className="p-2">{children}</td>
    </tr>
  )
}
