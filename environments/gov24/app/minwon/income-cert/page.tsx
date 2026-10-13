import Link from 'next/link'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function IncomeCertInfoPage() {
  const store = getStore()
  const persona = getActivePersona()

  const startHref = store.authed
    ? '/minwon/income-cert/apply'
    : '/auth?returnTo=/minwon/income-cert/apply'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="income-cert-info">
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 소득금액증명
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">
        소득금액증명 발급
      </h1>

      <section className="border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
          서비스 안내
        </div>
        <dl className="text-sm">
          <Row label="신청자격">본인의 종합·근로·사업소득 증명</Row>
          <Row label="수수료">인터넷 발급 무료</Row>
          <Row label="처리기간">즉시 발급 (확정신고 완료된 연도만 가능)</Row>
          <Row label="발급 가능 연도">2024년 / 2025년 귀속</Row>
          <Row label="발급방법">온라인 출력 또는 전자문서지갑 발송</Row>
        </dl>
      </section>

      <section className="mt-6 border border-gov-line">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold text-gov-ink">
          신청인 정보
        </div>
        <div className="px-4 py-3 text-sm">
          현재 로그인 페르소나의 신고 소득이 자동 연계됩니다.
          <div className="mt-2 text-gov-ink">
            <b>{persona.name}</b>
          </div>
        </div>
      </section>

      <div className="mt-6 flex justify-end gap-2">
        <Link href="/" className="gov-btn-secondary">
          취소
        </Link>
        <Link href={startHref} className="gov-btn-primary" data-testid="btn-start-apply">
          발급하기
        </Link>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex border-b border-gov-line last:border-b-0">
      <dt className="w-[140px] shrink-0 bg-[#FAFBFD] border-r border-gov-line px-4 py-2 font-medium">
        {label}
      </dt>
      <dd className="flex-1 px-4 py-2">{children}</dd>
    </div>
  )
}
