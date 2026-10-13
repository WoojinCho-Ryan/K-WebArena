import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'
import {
  matchForPersona,
  LIFECYCLES,
  CATEGORIES,
  HOUSEHOLD_SITUATIONS,
  type BojoService,
  type Filters,
} from '@/lib/matcher'

export const dynamic = 'force-dynamic'

function asArray(v: string | string[] | undefined): string[] {
  if (!v) return []
  return Array.isArray(v) ? v : [v]
}

export default function BojoResultPage({
  searchParams,
}: {
  searchParams?: {
    lifecycle?: string | string[]
    category?: string | string[]
    household?: string | string[]
  }
}) {
  const store = getStore()
  if (!store.authed) redirect('/auth?returnTo=/bojo24/result')
  if (!store.bojoConsented) redirect('/bojo24')

  const persona = getActivePersona()
  const filters: Filters = {
    lifecycle: asArray(searchParams?.lifecycle),
    category: asArray(searchParams?.category),
    household: asArray(searchParams?.household),
  }
  const { available, received } = matchForPersona(persona, filters)
  const filterActive =
    (filters.lifecycle?.length ?? 0) +
      (filters.category?.length ?? 0) +
      (filters.household?.length ?? 0) >
    0

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8" data-testid="bojo-result">
      <nav className="text-[12px] text-gov-subtle mb-2">
        보조금24 &gt; 맞춤안내 결과
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-2">
        {persona.name}님의 맞춤 안내 결과
      </h1>
      <p className="text-sm text-gov-subtle mb-6">
        ※ 본 결과는 행정정보 연계로 자동 산출된 것이며, 신청 시 별도 자격 확인이
        필요할 수 있습니다.
      </p>

      <div className="grid grid-cols-[260px_1fr] gap-6">
        {/* 필터 사이드바 */}
        <aside className="border border-gov-line h-fit sticky top-4">
          <div className="bg-[#F7F9FC] border-b border-gov-line px-3 py-2 font-semibold text-sm">
            상세 조건
          </div>
          <form action="/bojo24/result" method="GET" data-testid="filter-form">
            <FilterSection title="생애주기">
              {LIFECYCLES.map((l) => (
                <FilterCheckbox
                  key={l}
                  name="lifecycle"
                  value={l}
                  label={l}
                  checked={filters.lifecycle!.includes(l)}
                />
              ))}
            </FilterSection>
            <FilterSection title="가구상황">
              {HOUSEHOLD_SITUATIONS.map((h) => (
                <FilterCheckbox
                  key={h.key}
                  name="household"
                  value={h.key}
                  label={h.label}
                  checked={filters.household!.includes(h.key)}
                />
              ))}
            </FilterSection>
            <FilterSection title="관심주제">
              {CATEGORIES.map((c) => (
                <FilterCheckbox
                  key={c}
                  name="category"
                  value={c}
                  label={c}
                  checked={filters.category!.includes(c)}
                />
              ))}
            </FilterSection>
            <div className="p-3 border-t border-gov-line flex gap-2">
              <button
                type="submit"
                className="gov-btn-primary text-sm flex-1"
                data-testid="btn-filter-apply"
              >
                적용
              </button>
              <Link
                href="/bojo24/result"
                className="gov-btn-secondary text-sm flex-1 text-center"
                data-testid="btn-filter-reset"
              >
                초기화
              </Link>
            </div>
          </form>
        </aside>

        {/* 결과 본문 */}
        <section>
          {filterActive && (
            <div className="text-[12px] text-gov-subtle mb-3">
              필터 적용 중 ({[
                ...filters.lifecycle!,
                ...filters.category!,
                ...filters.household!,
              ].join(', ')})
            </div>
          )}

          <h2 className="gov-section">
            받을 수 있는 혜택 ({available.length})
          </h2>
          <div data-testid="available-list">
            {available.length === 0 ? (
              <div className="border border-dashed border-gov-line p-6 text-center text-gov-subtle text-sm">
                현재 조건으로 안내될 혜택이 없습니다.
              </div>
            ) : (
              <ul className="space-y-3">
                {available.map((s) => (
                  <ServiceCard
                    key={s.id}
                    svc={s}
                    received={false}
                    testIdPrefix="svc-avail"
                  />
                ))}
              </ul>
            )}
          </div>

          <h2 className="gov-section">이미 받고 있는 혜택 ({received.length})</h2>
          <div data-testid="received-list">
            {received.length === 0 ? (
              <div className="border border-dashed border-gov-line p-6 text-center text-gov-subtle text-sm">
                이미 받고 있는 혜택이 없습니다.
              </div>
            ) : (
              <ul className="space-y-3">
                {received.map((s) => (
                  <ServiceCard
                    key={s.id}
                    svc={s}
                    received={true}
                    testIdPrefix="svc-recv"
                  />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function FilterSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="px-3 py-2 border-b border-gov-line">
      <div className="font-medium text-sm text-gov-ink mb-2">{title}</div>
      <div className="flex flex-col gap-1.5 text-sm">{children}</div>
    </div>
  )
}

function FilterCheckbox({
  name,
  value,
  label,
  checked,
}: {
  name: string
  value: string
  label: string
  checked: boolean
}) {
  return (
    <label className="inline-flex items-center gap-1.5 cursor-pointer">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="accent-gov"
        data-testid={`filter-${name}-${value}`}
      />
      <span>{label}</span>
    </label>
  )
}

function ServiceCard({
  svc,
  received,
  testIdPrefix,
}: {
  svc: BojoService
  received: boolean
  testIdPrefix: string
}) {
  return (
    <li
      className="border border-gov-line p-4 bg-white"
      data-testid={`${testIdPrefix}-${svc.id}`}
      data-svc-id={svc.id}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] text-gov bg-gov-bg border border-gov-line px-2 py-0.5">
              {svc.org}
            </span>
            {svc.category.map((c) => (
              <span
                key={c}
                className="text-[11px] text-gov-subtle border border-gov-line px-2 py-0.5"
              >
                {c}
              </span>
            ))}
          </div>
          <Link
            href={`/bojo24/svc/${svc.id}`}
            className="text-lg font-semibold text-gov-ink hover:text-gov"
            data-testid={`svc-link-${svc.id}`}
          >
            {svc.name}
          </Link>
          <p className="text-sm text-gov-subtle mt-1">{svc.summary}</p>
        </div>
        <div className="shrink-0 flex flex-col gap-2">
          {received ? (
            <span className="px-3 py-1 border border-gov text-gov text-[12px]">
              수급 중
            </span>
          ) : (
            <Link
              href={`/bojo24/svc/${svc.id}`}
              className="gov-btn-primary text-sm"
              data-testid={`btn-apply-${svc.id}`}
            >
              신청하기
            </Link>
          )}
          <Link
            href={`/bojo24/svc/${svc.id}`}
            className="gov-btn-secondary text-sm"
          >
            상세보기
          </Link>
        </div>
      </div>
    </li>
  )
}
