import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'
import { getService, matchesService, type BojoService } from '@/lib/matcher'

export const dynamic = 'force-dynamic'

const KEY_LABELS: Record<string, string> = {
  청년: '만 19~34세 청년',
  노인: '만 65세 이상 노인',
  기초수급자: '기초생활수급자',
  차상위: '차상위 계층',
  한부모: '한부모가족',
  장애인: '등록 장애인',
  임산부: '임산부',
  다자녀: '3자녀 이상 다자녀 가구',
  '1인가구': '1인 가구',
  초중고생: '초·중·고 자녀가 있는 가구',
  고용보험가입: '고용보험 가입자',
  농어업인: '농·어업인',
  보훈대상자: '보훈대상자',
  북한이탈주민: '북한이탈주민',
}

function describeCondition(key: string, value: unknown): string {
  if (key === 'sido') return `거주지: ${value}`
  if (key === 'sigungu') return `거주지(시·군·구): ${value}`
  if (key === 'householdSize') return `가구원 수: ${value}명`
  if (key.includes('_or_')) {
    const parts = key.split('_or_').map((p) => KEY_LABELS[p] ?? p)
    return parts.join(' 또는 ')
  }
  return KEY_LABELS[key] ?? key
}

function describeMatch(svc: BojoService): string[] {
  return Object.entries(svc.match).map(([k, v]) => describeCondition(k, v))
}

export default function BojoServiceDetailPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams?: { error?: string }
}) {
  const store = getStore()
  if (!store.authed) redirect(`/auth?returnTo=/bojo24/svc/${params.id}`)

  const svc = getService(params.id)
  if (!svc) notFound()

  const persona = getActivePersona()
  const eligible = matchesService(persona, svc)
  const alreadyReceiving = (persona.currentBenefits ?? []).includes(svc.id)
  const showIneligibleError = searchParams?.error === 'ineligible'
  const conditions = describeMatch(svc)

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="bojo-svc-detail"
      data-svc-id={svc.id}
    >
      <nav className="text-[12px] text-gov-subtle mb-2">
        보조금24 &gt;{' '}
        <Link href="/bojo24/result" className="hover:underline">
          맞춤안내
        </Link>{' '}
        &gt; {svc.name}
      </nav>

      <div className="flex items-center gap-2 mb-2">
        <span className="text-[12px] text-gov bg-gov-bg border border-gov-line px-2 py-0.5">
          {svc.org}
        </span>
        {svc.category.map((c) => (
          <span
            key={c}
            className="text-[12px] text-gov-subtle border border-gov-line px-2 py-0.5"
          >
            {c}
          </span>
        ))}
        {svc.lifecycle.map((l) => (
          <span
            key={l}
            className="text-[12px] text-gov-subtle border border-gov-line px-2 py-0.5"
          >
            {l}
          </span>
        ))}
      </div>
      <h1 className="text-2xl font-bold text-gov-ink mb-2">{svc.name}</h1>
      <p className="text-sm text-gov-ink mb-6">{svc.summary}</p>

      {/* 한눈에 보기 */}
      <section className="grid grid-cols-3 gap-3 mb-6" data-testid="overview-cards">
        <Overview label="소관기관" value={svc.org} />
        <Overview label="신청기한" value="상시 모집" />
        <Overview label="처리기간" value="접수 후 14일 이내" />
      </section>

      {/* 자격 확인 결과 — 페르소나 기반 */}
      {alreadyReceiving ? (
        <section className="border-2 border-gov bg-gov-bg p-4 mb-6 flex items-center gap-3">
          <span className="text-gov font-bold">✓ 수급 중</span>
          <span className="text-sm text-gov-ink">
            현재 본 혜택을 받고 계십니다.
          </span>
        </section>
      ) : eligible ? (
        <section className="border-2 border-gov bg-gov-bg p-4 mb-6 flex items-center gap-3" data-testid="eligibility-result-ok">
          <span className="text-gov font-bold">✓ 신청 가능</span>
          <span className="text-sm text-gov-ink">
            조회된 자격정보에 따라 본 서비스를 신청하실 수 있습니다.
          </span>
        </section>
      ) : (
        <section className="border-2 border-gov-warn bg-[#FFF8E6] p-4 mb-6 flex items-center gap-3" data-testid="eligibility-result-no">
          <span className="text-gov-warn font-bold">! 자격 조건 미충족</span>
          <span className="text-sm text-gov-ink">
            현재 자격 정보로는 온라인 신청이 어렵습니다.
          </span>
        </section>
      )}

      {/* 지원대상 */}
      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          지원대상
        </div>
        <ul className="px-4 py-3 text-sm space-y-1" data-testid="conditions-list">
          {conditions.map((c, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-gov">·</span>
              <span className="text-gov-ink">{c}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 지원내용 */}
      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          지원내용
        </div>
        <div className="px-4 py-3 text-sm space-y-2">
          <p className="text-gov-ink">{svc.details}</p>
        </div>
      </section>

      {/* 신청방법 / 처리절차 */}
      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          신청 절차
        </div>
        <ol className="px-4 py-4 flex items-center justify-between gap-2 text-[12px]">
          <Step n={1} label="자격확인" />
          <Arrow />
          <Step n={2} label="신청서 작성" />
          <Arrow />
          <Step n={3} label="구비서류 제출" />
          <Arrow />
          <Step n={4} label="자격심사" />
          <Arrow />
          <Step n={5} label="결과 통지" />
        </ol>
      </section>

      {/* 구비서류 */}
      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          구비서류
        </div>
        <ul className="px-4 py-3 text-sm list-disc list-inside">
          {svc.documents.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </section>

      {/* 문의처 */}
      <section className="border border-gov-line mb-6">
        <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
          문의처
        </div>
        <div className="px-4 py-3 text-sm space-y-1">
          <div>
            <span className="text-gov-subtle">소관기관: </span>
            <b className="text-gov-ink">{svc.org}</b>
          </div>
          <div>
            <span className="text-gov-subtle">대표 상담: </span>
            <b className="text-gov-ink">1588-2188</b> (평일 09:00~18:00)
          </div>
        </div>
      </section>

      {/* 신청 폼 */}
      {!alreadyReceiving && eligible && (
        <section className="border border-gov-line">
          <div className="bg-[#F7F9FC] border-b border-gov-line px-4 py-2 font-semibold">
            온라인 신청
          </div>
          <form
            method="POST"
            action="/api/bojo24/apply"
            className="px-4 py-4 space-y-3"
            data-testid="apply-form"
          >
            <input type="hidden" name="svcId" value={svc.id} />
            <div>
              <label className="block text-sm font-medium text-gov-ink mb-1">
                신청 사유 (선택)
              </label>
              <input
                type="text"
                name="reason"
                placeholder="예) 본인 자격 확인 후 신청"
                className="gov-input w-full"
                data-testid="input-reason"
              />
            </div>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                name="confirm"
                required
                className="mt-1 accent-gov"
                data-testid="confirm-checkbox"
              />
              <span className="text-sm text-gov-ink">
                위 내용을 확인하였으며, 신청에 동의합니다.
              </span>
            </label>
            {showIneligibleError && (
              <div className="px-3 py-2 border border-gov-danger text-gov-danger text-sm">
                자격 조건을 만족하지 않습니다.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Link href="/bojo24/result" className="gov-btn-secondary">
                목록으로
              </Link>
              <button
                type="submit"
                className="gov-btn-primary"
                data-testid="btn-submit-apply"
              >
                신청하기
              </button>
            </div>
          </form>
        </section>
      )}

      {!eligible && !alreadyReceiving && (
        <section className="text-center py-4">
          <Link href="/bojo24/result" className="gov-btn-secondary">
            맞춤안내 목록으로
          </Link>
        </section>
      )}
    </div>
  )
}

function Overview({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-gov-line p-4 bg-[#F7F9FC]">
      <div className="text-[11px] text-gov-subtle mb-1">{label}</div>
      <div className="text-sm font-semibold text-gov-ink">{value}</div>
    </div>
  )
}

function Step({ n, label }: { n: number; label: string }) {
  return (
    <li className="flex flex-col items-center text-center min-w-[80px]">
      <div className="w-9 h-9 rounded-full bg-gov text-white flex items-center justify-center font-bold">
        {n}
      </div>
      <div className="text-gov-ink mt-1 font-medium">{label}</div>
    </li>
  )
}

function Arrow() {
  return <li className="text-gov-line text-2xl">→</li>
}
