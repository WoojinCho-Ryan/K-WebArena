import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { DrivingRecordCertPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'driving_record_cert')
  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">발급 내역이 없습니다</h1>
        <Link href="/minwon/driving-record" className="gov-btn-primary">발급 신청으로</Link>
      </div>
    )
  }
  const persona = getActivePersona()
  const p = last.payload as DrivingRecordCertPayload

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="driving-record-complete"
      data-gov24-complete="driving_record_cert"
      data-gov24-result={JSON.stringify(p)}>
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">발급이 완료되었습니다</h1>
        <p className="text-sm text-gov-ink">운전경력증명서 ({p.언어})가 발급되었습니다.</p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />
      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">발급 문서 미리보기</div>
        <table className="w-full text-sm">
          <tbody>
            <Row label={p.언어 === '영문' ? 'Name' : '성명'}>{persona.name}</Row>
            <Row label={p.언어 === '영문' ? 'License Type' : '면허 종류'}>{p.언어 === '영문' ? 'Class 1 Ordinary' : '제1종 보통'}</Row>
            <Row label={p.언어 === '영문' ? 'Years of Holding' : '면허 보유 기간'}>{p.언어 === '영문' ? 'Approx. 6 years' : '약 6년'}</Row>
            <Row label={p.언어 === '영문' ? 'Violations / Suspensions' : '위반·정지 이력'}>없음</Row>
            <Row label={p.언어 === '영문' ? 'Purpose' : '사용목적'}>{p.사용목적}</Row>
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
      <th className="w-[160px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">{label}</th>
      <td className="p-2">{children}</td>
    </tr>
  )
}
