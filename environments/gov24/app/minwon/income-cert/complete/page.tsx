import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { IncomeCertPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'
import { syntheticIncome, won } from '@/lib/income'

export const dynamic = 'force-dynamic'

export default function IncomeCertCompletePage() {
  const store = getStore()
  const last = [...store.completions]
    .reverse()
    .find((c) => c.type === 'income_cert')

  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">발급 내역이 없습니다</h1>
        <Link href="/minwon/income-cert" className="gov-btn-primary">
          발급 신청으로 이동
        </Link>
      </div>
    )
  }

  const persona = getActivePersona()
  const payload = last.payload as IncomeCertPayload
  const income = syntheticIncome(persona, payload.과세연도, payload.소득종류)

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="income-cert-complete"
      data-gov24-complete="income_cert"
      data-gov24-result={JSON.stringify(payload)}
    >
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">
          발급이 완료되었습니다
        </h1>
        <p className="text-sm text-gov-ink">
          {payload.과세연도}년 귀속 소득금액증명 ({payload.소득종류})이 정상적으로
          발급되었습니다.
        </p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />

      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          발급 문서 미리보기
        </div>
        <div className="px-6 py-6 text-sm">
          <div className="text-center font-bold text-lg mb-4">
            소득금액증명 ({payload.과세연도}년 귀속 · {payload.소득종류})
          </div>
          <table className="w-full border-t border-gov-ink text-sm">
            <tbody>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  성명
                </th>
                <td className="p-2">{persona.name}</td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  주민등록번호
                </th>
                <td className="p-2">
                  {persona.rrn.split('-')[0]}-{persona.rrn.split('-')[1]?.[0]}******
                </td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  근로소득금액
                </th>
                <td className="p-2">{won(income.근로)}</td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  사업소득금액
                </th>
                <td className="p-2">{won(income.사업)}</td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  종합소득금액
                </th>
                <td className="p-2 font-semibold">{won(income.종합)}</td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  사용용도
                </th>
                <td className="p-2">{payload.사용용도}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">
          정부24 홈
        </Link>
      </div>
    </div>
  )
}
