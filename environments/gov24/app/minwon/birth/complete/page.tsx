import Link from 'next/link'
import { getStore } from '@/lib/store'
import type { BirthRegisterPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  const last = [...store.completions].reverse().find((c) => c.type === 'birth_register')
  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">신고 내역이 없습니다</h1>
        <Link href="/minwon/birth" className="gov-btn-primary">출생신고로</Link>
      </div>
    )
  }
  const p = last.payload as BirthRegisterPayload

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="birth-complete"
      data-gov24-complete="birth_register"
      data-gov24-result={JSON.stringify(p)}>
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">출생신고가 접수되었습니다</h1>
        <p className="text-sm text-gov-ink">출생아: {p.출생아.이름} ({p.출생아.생년월일})</p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />
      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">신고 내역</div>
        <table className="w-full text-sm">
          <tbody>
            <Row label="출생아 이름">{p.출생아.이름}</Row>
            <Row label="생년월일">{p.출생아.생년월일}</Row>
            <Row label="성별">{p.출생아.성별}</Row>
            <Row label="출생장소">{p.출생아.출생장소}</Row>
            <Row label="부">{p.부성명}</Row>
            <Row label="모">{p.모성명}</Row>
            <Row label="신고인">{p.신고인성명} ({p.신고인구분})</Row>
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
