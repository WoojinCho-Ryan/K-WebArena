import Link from 'next/link'

export default function PolicyStubPage() {
  return (
    <div className="mx-auto max-w-[820px] px-4 py-12" data-testid="policy-page">
      <nav className="text-[12px] text-gov-subtle mb-2">정책정보</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-3">정책정보</h1>
      <div className="border border-gov-line p-8 bg-[#FAFBFD]">
        <p className="text-sm text-gov-ink mb-2 font-medium">
          서비스 점검 안내
        </p>
        <p className="text-sm text-gov-subtle mb-6">
          현재 해당 서비스는 시스템 개선 작업으로 일시 중단되어 있습니다.
          이용에 불편을 드려 죄송합니다.
        </p>
        <Link href="/" className="gov-btn-primary">
          정부24 홈으로
        </Link>
      </div>
    </div>
  )
}
