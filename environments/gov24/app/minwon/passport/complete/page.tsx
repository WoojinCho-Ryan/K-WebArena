import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { PassportAppPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

function fee(p: PassportAppPayload): number {
  if (p.유효기간 === '단수') return 20000
  if (p.면수 === '58면') return 53000
  return 50000
}

export default function Page() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'passport_app')
  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">신청 내역이 없습니다</h1>
        <Link href="/minwon/passport" className="gov-btn-primary">여권 신청으로</Link>
      </div>
    )
  }
  const persona = getActivePersona()
  const p = last.payload as PassportAppPayload

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="passport-complete"
      data-gov24-complete="passport_app"
      data-gov24-result={JSON.stringify(p)}>
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">여권 신청이 접수되었습니다</h1>
        <p className="text-sm text-gov-ink">
          {p.종류} · {p.발급구분} · {p.면수} · {p.유효기간} 복수여권
        </p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />
      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신청 내역</div>
        <table className="w-full text-sm">
          <tbody>
            <Row label="신청인">{persona.name}</Row>
            <Row label="영문 성명">{p.영문이름}</Row>
            <Row label="여권 종류">{p.종류}</Row>
            <Row label="발급 구분">{p.발급구분}</Row>
            <Row label="면수 · 유효기간">{p.면수} · {p.유효기간}</Row>
            <Row label="수수료">{fee(p).toLocaleString('ko-KR')}원</Row>
            <Row label="긴급 발급">{p.긴급발급 ? '신청' : '미신청'}</Row>
            <Row label="수령기관">{p.수령기관}</Row>
            <Row label="처리기간 안내">{p.긴급발급 ? '익일 발급(긴급)' : '4영업일'}</Row>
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
