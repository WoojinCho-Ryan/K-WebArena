import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { HealthInsuranceCertPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'health_insurance_cert')
  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">발급 내역이 없습니다</h1>
        <Link href="/minwon/health-insurance" className="gov-btn-primary">발급 신청으로</Link>
      </div>
    )
  }
  const persona = getActivePersona()
  const p = last.payload as HealthInsuranceCertPayload

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="health-insurance-complete"
      data-gov24-complete="health_insurance_cert"
      data-gov24-result={JSON.stringify(p)}>
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">발급이 완료되었습니다</h1>
        <p className="text-sm text-gov-ink">건강보험 자격확인서 ({p.자격유형})가 발급되었습니다.</p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />
      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">발급 문서 미리보기</div>
        <table className="w-full text-sm">
          <tbody>
            <Row label="가입자 성명">{p.가입자}</Row>
            <Row label="자격 유형">{p.자격유형}</Row>
            <Row label="자격 취득일">{persona.address.since}</Row>
            <Row label="사용용도">{p.사용용도}</Row>
            <Row label="발급기관">국민건강보험공단</Row>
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
