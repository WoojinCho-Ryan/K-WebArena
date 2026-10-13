import Link from 'next/link'

export default function ConfirmationBlock({
  confirmationNumber,
  ts,
}: {
  confirmationNumber: string
  ts: string
}) {
  return (
    <section
      className="mb-6 border border-gov-line bg-[#FAFBFD]"
      data-testid="confirmation-block"
    >
      <div className="px-4 py-3 flex items-start justify-between gap-4">
        <div>
          <div className="text-[12px] text-gov-subtle mb-0.5">문서확인번호</div>
          <div
            className="font-mono text-lg font-bold text-gov tracking-wider"
            data-testid="confirmation-number"
          >
            {confirmationNumber}
          </div>
          <div className="text-[11px] text-gov-subtle mt-1">접수일시 {ts}</div>
        </div>
        <Link
          href={`/verify?docNumber=${encodeURIComponent(confirmationNumber)}`}
          className="gov-btn-secondary text-[12px] px-3 py-1.5"
          data-testid="link-verify-this"
        >
          진위확인
        </Link>
      </div>
    </section>
  )
}
