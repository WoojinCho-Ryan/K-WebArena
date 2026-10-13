import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getStore, getActivePersona, COMPLETION_LABELS } from '@/lib/store'
import type { Completion } from '@/lib/store'

export const dynamic = 'force-dynamic'

const DETAIL_PATH: Record<Completion['type'], string | null> = {
  resident_copy: '/minwon/resident-copy/complete',
  family_relation_cert: '/minwon/family-relation/complete',
  income_cert: '/minwon/income-cert/complete',
  health_insurance_cert: '/minwon/health-insurance/complete',
  driving_record_cert: '/minwon/driving-record/complete',
  local_tax_cert: '/minwon/local-tax-cert/complete',
  passport_app: '/minwon/passport/complete',
  move_in: '/minwon/move-in/complete',
  birth_register: '/minwon/birth/complete',
  marriage_register: '/minwon/marriage/complete',
  bojo_apply: '/bojo24/complete',
  verify_check: null,
}

function describe(c: Completion): string {
  switch (c.type) {
    case 'resident_copy':
      return `주민등록표 ${c.payload.docType} ${c.payload.copies}통 (${c.payload.delivery})`
    case 'family_relation_cert':
      return `가족관계증명서 ${c.payload.형태} ${c.payload.copies}통`
    case 'income_cert':
      return `${c.payload.과세연도}년 ${c.payload.소득종류} ${c.payload.copies}통`
    case 'health_insurance_cert':
      return `자격유형: ${c.payload.자격유형}, ${c.payload.copies}통`
    case 'driving_record_cert':
      return `${c.payload.언어} · 사용목적: ${c.payload.사용목적}`
    case 'local_tax_cert':
      return `사용용도: ${c.payload.사용용도}${c.payload.유효기간연장 ? ' · 90일 유효' : ''}`
    case 'passport_app':
      return `${c.payload.종류}여권 ${c.payload.발급구분} · ${c.payload.면수} · ${c.payload.유효기간}`
    case 'move_in':
      return `${c.payload.newAddress.sido} ${c.payload.newAddress.sigungu}으로 전입`
    case 'birth_register':
      return `${c.payload.출생아.이름} (${c.payload.출생아.생년월일})`
    case 'marriage_register':
      return `${c.payload.본인성명} ↔ ${c.payload.배우자성명}`
    case 'bojo_apply':
      return `보조금 신청 — ${c.payload.svcId}`
    case 'verify_check':
      return `진위확인 — ${c.payload.docNumber} (${c.payload.result})`
  }
}

export default function MyPage() {
  const store = getStore()
  if (!store.authed) {
    redirect('/auth?returnTo=/mypage')
  }
  const persona = getActivePersona()
  const items = [...store.completions].reverse()
  const certCount = items.filter((c) =>
    ['resident_copy', 'family_relation_cert', 'income_cert',
     'health_insurance_cert', 'driving_record_cert', 'local_tax_cert'].includes(c.type)
  ).length
  const applyCount = items.filter((c) =>
    ['passport_app', 'move_in', 'birth_register', 'marriage_register', 'bojo_apply'].includes(c.type)
  ).length

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="mypage">
      <nav className="text-[12px] text-gov-subtle mb-2">마이페이지</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">
        {persona.name}님의 마이페이지
      </h1>

      {/* 페르소나 정보 카드 */}
      <section className="grid grid-cols-3 gap-3 mb-8" data-testid="profile-cards">
        <ProfileCard label="이름">{persona.name}</ProfileCard>
        <ProfileCard label="생년월일">{persona.birth}</ProfileCard>
        <ProfileCard label="연락처">{persona.phone}</ProfileCard>
        <ProfileCard label="주민등록 주소">
          <span className="text-[13px]">
            ({persona.address.zipcode}) {persona.address.sido}{' '}
            {persona.address.sigungu} {persona.address.road}
          </span>
        </ProfileCard>
        <ProfileCard label="세대 구성원">
          {persona.household.members.length}명
        </ProfileCard>
        <ProfileCard label="세대주 여부">
          {persona.household.isHead ? '세대주' : '세대원'}
        </ProfileCard>
      </section>

      {/* 신청·발급 통계 */}
      <section className="grid grid-cols-3 gap-3 mb-8" data-testid="stat-cards">
        <StatCard label="총 처리 건수" value={items.length} />
        <StatCard label="발급 문서" value={certCount} />
        <StatCard label="신청·신고·접수" value={applyCount} />
      </section>

      {/* 신청·발급 내역 */}
      <h2 className="gov-section">신청·발급 내역</h2>
      {items.length === 0 ? (
        <div
          className="border border-dashed border-gov-line p-10 text-center text-sm text-gov-subtle"
          data-testid="empty-history"
        >
          최근 신청·발급 내역이 없습니다.
          <div className="mt-3">
            <Link href="/" className="gov-btn-primary text-sm">
              민원·서비스 둘러보기
            </Link>
          </div>
        </div>
      ) : (
        <ul className="border-t-2 border-gov" data-testid="history-list">
          {items.map((c, idx) => {
            const label = COMPLETION_LABELS[c.type]
            const detail = DETAIL_PATH[c.type]
            return (
              <li
                key={idx}
                className="border-b border-gov-line"
                data-testid={`history-item-${idx}`}
                data-completion-type={c.type}
                data-confirmation-number={c.confirmationNumber}
              >
                <div className="px-4 py-4 flex items-start gap-4">
                  <div className="w-[110px] shrink-0">
                    <div className="text-[11px] text-gov bg-gov-bg border border-gov-line px-2 py-0.5 inline-block">
                      {label}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-gov-ink font-medium">{describe(c)}</div>
                    <div className="text-[12px] text-gov-subtle mt-1">
                      문서확인번호{' '}
                      <span className="font-mono text-gov">
                        {c.confirmationNumber}
                      </span>{' '}
                      · 접수일시 {c.ts}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    {detail && (
                      <Link
                        href={detail}
                        className="gov-btn-secondary text-[12px] px-3 py-1"
                      >
                        상세보기
                      </Link>
                    )}
                    <Link
                      href={`/verify?docNumber=${encodeURIComponent(
                        c.confirmationNumber,
                      )}`}
                      className="gov-btn-secondary text-[12px] px-3 py-1"
                    >
                      진위확인
                    </Link>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-8 text-right">
        <form action="/api/auth/logout" method="POST" className="inline">
          <button type="submit" className="gov-btn-secondary">
            로그아웃
          </button>
        </form>
      </div>
    </div>
  )
}

function ProfileCard({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="border border-gov-line p-3">
      <div className="text-[11px] text-gov-subtle mb-0.5">{label}</div>
      <div className="text-sm font-medium text-gov-ink">{children}</div>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-gov-line p-4 bg-[#F7F9FC] text-center">
      <div className="text-[12px] text-gov-subtle mb-1">{label}</div>
      <div className="text-2xl font-bold text-gov">{value}</div>
    </div>
  )
}
