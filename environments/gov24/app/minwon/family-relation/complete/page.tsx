import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { FamilyRelationCertPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function FamilyRelationCompletePage() {
  const store = getStore()
  const last = [...store.completions]
    .reverse()
    .find((c) => c.type === 'family_relation_cert')

  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">발급 내역이 없습니다</h1>
        <Link href="/minwon/family-relation" className="gov-btn-primary">
          발급 신청으로 이동
        </Link>
      </div>
    )
  }

  const persona = getActivePersona()
  const payload = last.payload as FamilyRelationCertPayload

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="family-relation-complete"
      data-gov24-complete="family_relation_cert"
      data-gov24-result={JSON.stringify(payload)}
    >
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">
          발급이 완료되었습니다
        </h1>
        <p className="text-sm text-gov-ink">
          가족관계증명서 ({payload.형태})가 정상적으로 발급되었습니다.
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
            가족관계증명서 ({payload.형태})
          </div>
          <table className="w-full border-t border-gov-ink text-sm">
            <tbody>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  본인 등록기준지
                </th>
                <td className="p-2">
                  {persona.address.sido} {persona.address.sigungu}{' '}
                  {persona.address.road}
                </td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left align-top">
                  가족 구성
                </th>
                <td className="p-2">
                  <ul className="space-y-1">
                    {(payload.형태 === '특정'
                      ? persona.household.members.filter((m) => {
                          if (payload.특정대상 === '본인') return m.relation.includes('본인')
                          if (payload.특정대상 === '배우자') return m.relation === '배우자'
                          if (payload.특정대상 === '자녀') return m.relation === '자녀'
                          if (payload.특정대상 === '부모') return false
                          return true
                        })
                      : persona.household.members
                    ).map((m) => (
                      <li key={m.rrn}>
                        {m.relation} · {m.name} ({maskRrn(m.rrn, payload.주민번호뒷자리)})
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
              {payload.형태 === '상세' && payload.과거가족관계포함 && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                    과거 가족관계
                  </th>
                  <td className="p-2 text-gov-subtle">
                    (별지 — 시드 데이터에는 과거 가족관계 정보가 포함되어 있지 않음)
                  </td>
                </tr>
              )}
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

function maskRrn(rrn: string, showBack: boolean): string {
  const [front, back] = rrn.split('-')
  if (!back) return rrn
  if (showBack) return `${front}-${back}`
  return `${front}-${back[0]}******`
}
