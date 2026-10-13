import Link from 'next/link'
import indexJson from '@/data/search_index.json'

export const dynamic = 'force-dynamic'

type Entry = {
  id: string
  kind: '민원' | '보조금' | '정보'
  title: string
  keywords: string[]
  snippet: string
  answer: string | null
  source: string
  href: string | null
}

const INDEX = indexJson as Entry[]

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .split(/[\s,]+/)
    .filter((s) => s.length > 0)
}

function score(entry: Entry, tokens: string[]): number {
  if (tokens.length === 0) return 0
  const hay = (
    entry.title +
    ' ' +
    entry.keywords.join(' ') +
    ' ' +
    entry.snippet +
    ' ' +
    (entry.answer ?? '')
  ).toLowerCase()
  let s = 0
  for (const t of tokens) {
    if (entry.keywords.map((k) => k.toLowerCase()).includes(t)) s += 3
    if (entry.title.toLowerCase().includes(t)) s += 2
    if (hay.includes(t)) s += 1
  }
  return s
}

export default function SearchPage({
  searchParams,
}: {
  searchParams?: { q?: string; kind?: string }
}) {
  const q = (searchParams?.q ?? '').trim()
  const kindFilter = searchParams?.kind ?? ''
  const tokens = tokenize(q)

  const candidates = INDEX.filter(
    (e) => !kindFilter || e.kind === kindFilter,
  )
  const ranked = q
    ? candidates
        .map((e) => ({ e, s: score(e, tokens) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s || a.e.id.localeCompare(b.e.id))
        .map((x) => x.e)
    : candidates

  const counts = {
    전체: ranked.length,
    민원: ranked.filter((e) => e.kind === '민원').length,
    보조금: ranked.filter((e) => e.kind === '보조금').length,
    정보: ranked.filter((e) => e.kind === '정보').length,
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="search-page">
      <form action="/search" className="mb-6">
        <div className="flex border-2 border-gov max-w-[640px]">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="민원·보조금·정책정보 검색"
            className="flex-1 px-3 py-2 outline-none"
            data-testid="search-input"
          />
          <button
            type="submit"
            className="bg-gov text-white px-5 font-semibold"
            data-testid="search-submit"
          >
            검색
          </button>
        </div>
      </form>

      {q && (
        <p className="text-sm text-gov-subtle mb-4" data-testid="search-meta">
          <b className="text-gov-ink">"{q}"</b> 검색 결과 {ranked.length}건
        </p>
      )}

      {/* 분류 탭 */}
      <ul className="flex border-b border-gov-line mb-4 text-sm" data-testid="kind-tabs">
        {(['전체', '민원', '보조금', '정보'] as const).map((label) => {
          const targetKind = label === '전체' ? '' : label
          const active = kindFilter === targetKind
          const params = new URLSearchParams()
          if (q) params.set('q', q)
          if (targetKind) params.set('kind', targetKind)
          return (
            <li key={label}>
              <Link
                href={`/search?${params.toString()}`}
                data-testid={`kind-tab-${label}`}
                className={`block px-4 py-2 border-b-2 ${
                  active
                    ? 'border-gov text-gov font-semibold'
                    : 'border-transparent text-gov-subtle'
                }`}
              >
                {label} ({counts[label]})
              </Link>
            </li>
          )
        })}
      </ul>

      <ul className="space-y-4" data-testid="search-results">
        {ranked.length === 0 && (
          <li className="border border-dashed border-gov-line p-8 text-center text-gov-subtle text-sm">
            {q
              ? `"${q}" 에 해당하는 결과가 없습니다.`
              : '검색어를 입력해 주세요.'}
          </li>
        )}
        {ranked.map((e) => (
          <li
            key={e.id}
            data-testid={`result-${e.id}`}
            data-kind={e.kind}
            className="border border-gov-line p-4"
          >
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`text-[11px] px-2 py-0.5 border ${
                  e.kind === '민원'
                    ? 'border-gov text-gov bg-gov-bg'
                    : e.kind === '보조금'
                    ? 'border-gov-warn text-gov-warn'
                    : 'border-gov-line text-gov-subtle'
                }`}
              >
                {e.kind}
              </span>
              <span className="text-[11px] text-gov-subtle">{e.source}</span>
            </div>
            {e.href ? (
              <Link
                href={e.href}
                className="text-lg font-semibold text-gov-ink hover:text-gov"
                data-testid={`result-title-${e.id}`}
              >
                {e.title}
              </Link>
            ) : (
              <h3
                className="text-lg font-semibold text-gov-ink"
                data-testid={`result-title-${e.id}`}
              >
                {e.title}
              </h3>
            )}
            <p className="text-sm text-gov-subtle mt-1">{e.snippet}</p>
            {e.answer && (
              <div
                className="mt-2 bg-gov-bg border-l-4 border-gov px-3 py-2 text-sm text-gov-ink"
                data-testid={`result-answer-${e.id}`}
              >
                {e.answer}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
