import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[720px] px-4 py-16 text-center" data-testid="page-404">
      <div className="text-[80px] leading-none font-bold text-gov mb-2">404</div>
      <h1 className="text-2xl font-bold text-gov-ink mb-3">
        요청하신 페이지를 찾을 수 없습니다
      </h1>
      <p className="text-sm text-gov-subtle mb-8">
        주소가 잘못 입력되었거나, 페이지 주소가 변경 또는 삭제되어 요청하신
        페이지를 찾을 수 없습니다. 입력하신 주소를 다시 한 번 확인해 주세요.
      </p>
      <div className="flex justify-center gap-2">
        <Link href="/" className="gov-btn-primary">
          정부24 홈으로
        </Link>
        <Link href="/search" className="gov-btn-secondary">
          통합검색
        </Link>
      </div>
    </div>
  )
}
