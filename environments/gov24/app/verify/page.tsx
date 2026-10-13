import Link from 'next/link'
import { getStore } from '@/lib/store'
import { lookupDocument } from '@/lib/verify'

export const dynamic = 'force-dynamic'

export default function VerifyPage({
  searchParams,
}: {
  searchParams?: { docNumber?: string; error?: string }
}) {
  const docNumber = (searchParams?.docNumber ?? '').trim().toUpperCase()
  const found = docNumber ? lookupDocument(docNumber) : null
  const result: '정상' | '위변조의심' | '확인불가' | null = docNumber
    ? (found?.result ?? '확인불가')
    : null

  // 마지막 verify_check completion에서 보조 정보 노출 (state_assert 디버깅용)
  const store = getStore()
  const lastCheck = [...store.completions]
    .reverse()
    .find((c) => c.type === 'verify_check')

  return (
    <div className="mx-auto max-w-[820px] px-4 py-8" data-testid="verify-page">
      <nav className="text-[12px] text-gov-subtle mb-2">사실/진위확인</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-2">
        발급문서 진위확인
      </h1>
      <p className="text-sm text-gov-subtle mb-6">
        정부24·동주민센터 등에서 발급된 문서의 문서확인번호를 입력하면 위·변조
        여부를 확인할 수 있습니다.
      </p>

      <form
        method="POST"
        action="/api/verify"
        className="border border-gov-line p-5"
        data-testid="verify-form"
      >
        <label className="block text-sm font-medium text-gov-ink mb-1 gov-required">
          문서확인번호
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            name="docNumber"
            defaultValue={docNumber}
            placeholder="예) 1612-0501-A001"
            className="gov-input flex-1"
            data-testid="input-docNumber"
            required
          />
          <button
            type="submit"
            className="gov-btn-primary"
            data-testid="btn-verify-submit"
          >
            확인
          </button>
        </div>
        <p className="text-[12px] text-gov-subtle mt-2">
          ※ 문서확인번호는 발급문서 하단에 표기되어 있습니다.
        </p>
      </form>

      {searchParams?.error === 'empty' && (
        <div
          className="mt-3 px-3 py-2 border border-gov-danger text-gov-danger text-sm"
          data-testid="verify-error"
        >
          문서확인번호를 입력해 주세요.
        </div>
      )}

      {result && (
        <section
          className="mt-6"
          data-testid="verify-result"
          data-gov24-complete="verify_check"
          data-gov24-result={JSON.stringify({ docNumber, result })}
        >
          {result === '정상' && (
            <div className="border-2 border-gov bg-gov-bg p-5">
              <div className="font-bold text-gov text-lg mb-2">정상 발급 문서</div>
              <dl className="text-sm space-y-1">
                <Row label="문서종류">{found?.type}</Row>
                <Row label="발급일자">{found?.issuedAt}</Row>
                <Row label="발급기관">{found?.issuedBy}</Row>
                <Row label="문서확인번호">{docNumber}</Row>
              </dl>
            </div>
          )}
          {result === '위변조의심' && (
            <div className="border-2 border-gov-danger bg-white p-5">
              <div className="font-bold text-gov-danger text-lg mb-2">
                위·변조 의심 문서
              </div>
              <p className="text-sm text-gov-ink mb-2">
                해당 문서확인번호는 발급정보와 일치하지 않습니다. 발급기관에
                재확인이 필요합니다.
              </p>
              <dl className="text-sm space-y-1">
                <Row label="문서확인번호">{docNumber}</Row>
                {found?.note && <Row label="사유">{found.note}</Row>}
              </dl>
            </div>
          )}
          {result === '확인불가' && (
            <div className="border border-gov-line p-5">
              <div className="font-bold text-gov-ink text-lg mb-2">
                확인불가 — 발급 정보를 찾을 수 없습니다
              </div>
              <p className="text-sm text-gov-subtle">
                입력하신 문서확인번호 (<b>{docNumber}</b>) 에 해당하는 발급
                기록이 없습니다. 번호를 다시 확인해 주세요.
              </p>
            </div>
          )}
        </section>
      )}

      <div className="mt-6 text-right">
        <Link href="/" className="gov-btn-secondary">
          정부24 홈
        </Link>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex">
      <dt className="w-[120px] shrink-0 font-medium">{label}</dt>
      <dd className="flex-1">{children}</dd>
    </div>
  )
}
