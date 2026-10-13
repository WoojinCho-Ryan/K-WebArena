import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'
import type { ResidentCopyPayload } from '@/lib/store'
import ConfirmationBlock from '@/components/ConfirmationBlock'

export const dynamic = 'force-dynamic'

export default function ResidentCopyCompletePage() {
  const store = getStore()
  const last = [...store.completions]
    .reverse()
    .find((c) => c.type === 'resident_copy')

  if (!last) {
    return (
      <div className="mx-auto max-w-[800px] px-4 py-12 text-center">
        <h1 className="text-xl font-bold mb-2">발급 내역이 없습니다</h1>
        <p className="text-gov-subtle mb-6">
          먼저 발급을 신청해 주세요.
        </p>
        <Link href="/minwon/resident-copy" className="gov-btn-primary">
          발급 신청으로 이동
        </Link>
      </div>
    )
  }

  const persona = getActivePersona()
  const payload = last.payload as ResidentCopyPayload
  const isDeungbon = payload.docType === '등본'

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="resident-copy-complete"
      data-gov24-complete="resident_copy"
      data-gov24-result={JSON.stringify(payload)}
    >
      <div className="border-2 border-gov bg-gov-bg p-6 text-center mb-6">
        <h1 className="text-2xl font-bold text-gov mb-1">
          발급이 완료되었습니다
        </h1>
        <p className="text-sm text-gov-ink">
          주민등록표 {payload.docType}이(가) 정상적으로 발급되었습니다.
        </p>
      </div>

      <ConfirmationBlock
        confirmationNumber={last.confirmationNumber}
        ts={last.ts}
      />

      {/* 발급 문서 더미 미리보기 */}
      <section className="mb-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          발급 문서 미리보기
        </div>
        <div className="px-6 py-6 text-sm">
          <div className="text-center font-bold text-lg mb-4">
            주 민 등 록 표 ({payload.docType})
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
                  {maskRrn(persona.rrn, isDeungbon ? false : payload.주민번호뒷자리 ?? false)}
                </td>
              </tr>
              <tr className="border-b border-gov-line">
                <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                  주소
                </th>
                <td className="p-2">
                  {persona.address.sido} {persona.address.sigungu}{' '}
                  {persona.address.road}
                  {(isDeungbon ? payload.상세주소 : true) &&
                    ` ${persona.address.detail}`}
                </td>
              </tr>
              {isDeungbon && payload.세대주세대원표시 && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left align-top">
                    세대주 및 세대원
                  </th>
                  <td className="p-2">
                    <ul className="space-y-1">
                      {persona.household.members.map((m) => (
                        <li key={m.rrn}>
                          {m.relation} · {m.name} (
                          {maskRrn(m.rrn, payload.세대원주민번호뒷자리 ?? false)})
                          {payload.전입일변동일변동사유 && (
                            <span className="text-gov-subtle">
                              {' '}
                              · 전입일 {m.전입일}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              )}
              {isDeungbon && payload.세대구성사유일자 && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                    세대구성 사유 / 일자
                  </th>
                  <td className="p-2">
                    {persona.household.구성사유} / {persona.household.구성일}
                  </td>
                </tr>
              )}
              {isDeungbon && payload.주소변경이력 && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left align-top">
                    과거 주소 변경 이력
                  </th>
                  <td className="p-2">
                    <ul className="space-y-1">
                      {persona.pastAddresses.map((a, i) => (
                        <li key={i}>
                          {a.address} ({a.period}, {a.변동사유})
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              )}
              {!isDeungbon && payload.과거주소변동 !== 'none' && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left align-top">
                    과거 주소 변동
                  </th>
                  <td className="p-2">
                    <ul className="space-y-1">
                      {filterPastAddresses(
                        persona.pastAddresses,
                        payload.과거주소변동 ?? 'none',
                      ).map((a, i) => (
                        <li key={i}>
                          {a.address} ({a.period}, {a.변동사유})
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              )}
              {!isDeungbon && payload.병역사항 && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                    병역사항
                  </th>
                  <td className="p-2">{persona.병역}</td>
                </tr>
              )}
              {!isDeungbon && payload.세대주관계 && (
                <tr className="border-b border-gov-line">
                  <th className="w-[140px] bg-[#FAFBFD] border-r border-gov-line p-2 text-left">
                    세대주 및 관계
                  </th>
                  <td className="p-2">
                    {persona.name} · 본인(세대주)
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
        <Link
          href="/minwon/resident-copy/apply"
          className="gov-btn-primary"
          data-testid="btn-apply-again"
        >
          추가 발급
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

function filterPastAddresses(
  past: Array<{ address: string; period: string; 변동사유: string }>,
  mode: 'none' | 'recent' | 'all',
) {
  if (mode === 'none') return []
  if (mode === 'all') return past
  // recent: 최근 5년 이내. period 끝 연도가 FIXED_NOW(2026)-5 = 2021 이상
  return past.filter((p) => {
    const m = p.period.match(/(\d{4})\s*$/)
    if (!m) return true
    return Number(m[1]) >= 2021
  })
}
