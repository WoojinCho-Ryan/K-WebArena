import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function Bojo24EntryPage({
  searchParams,
}: {
  searchParams?: { error?: string }
}) {
  const store = getStore()
  if (!store.authed) {
    redirect('/auth?returnTo=/bojo24')
  }
  const persona = getActivePersona()
  const showError = searchParams?.error === 'consent'

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8" data-testid="bojo-entry">
      <nav className="text-[12px] text-gov-subtle mb-2">보조금24 &gt; 맞춤안내</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">보조금24 맞춤안내</h1>

      <section className="border border-gov-line bg-gov-bg p-5 mb-6">
        <h2 className="font-semibold text-gov-ink mb-2">
          {persona.name}님께 맞는 정부·지자체 혜택을 한 번에 안내해 드립니다
        </h2>
        <p className="text-sm text-gov-ink/90 leading-relaxed">
          정부24가 보유한 행정정보를 활용해 본인이 받을 수 있는 보조금·서비스를
          맞춤 안내합니다. 안내를 받으시려면 아래 정보 연계에 동의해 주세요.
        </p>
      </section>

      {store.bojoConsented ? (
        <section
          className="border border-gov-line p-5"
          data-testid="bojo-already-consented"
        >
          <p className="text-sm text-gov-ink mb-3">
            이미 정보연계에 동의하셨습니다. 맞춤안내 결과를 바로 확인해 주세요.
          </p>
          <Link href="/bojo24/result" className="gov-btn-primary">
            맞춤안내 결과 보기
          </Link>
        </section>
      ) : (
        <form method="POST" action="/api/bojo24/consent" data-testid="bojo-consent-form">
          <h2 className="gov-section">정보연계 동의</h2>
          <div className="border border-gov-line bg-white p-5 space-y-3">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                name="consent_qualification"
                className="mt-1 accent-gov"
                data-testid="consent-qualification"
              />
              <div>
                <div className="font-medium text-gov-ink gov-required">
                  자격정보 연계 동의
                </div>
                <div className="text-[12px] text-gov-subtle">
                  소득·재산·가구원 정보 등 자격 판단에 필요한 행정정보의 조회·연계에 동의합니다.
                </div>
              </div>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                name="consent_child_info"
                className="mt-1 accent-gov"
                data-testid="consent-child-info"
              />
              <div>
                <div className="font-medium text-gov-ink gov-required">
                  14세 미만 자녀 정보 활용 동의
                </div>
                <div className="text-[12px] text-gov-subtle">
                  세대 내 14세 미만 자녀의 보조금 안내를 위해 자녀 정보 활용에 동의합니다.
                </div>
              </div>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1 accent-gov" />
              <div>
                <div className="font-medium text-gov-ink">
                  마케팅·알림 수신 (선택)
                </div>
                <div className="text-[12px] text-gov-subtle">
                  새로운 혜택이 안내될 때 알림을 받습니다.
                </div>
              </div>
            </label>
          </div>

          {showError && (
            <div
              className="mt-3 px-3 py-2 border border-gov-danger text-gov-danger text-sm"
              data-testid="consent-error"
            >
              필수 동의 항목을 모두 체크해 주세요.
            </div>
          )}

          <div className="mt-6 flex justify-end gap-2">
            <Link href="/" className="gov-btn-secondary">
              취소
            </Link>
            <button
              type="submit"
              className="gov-btn-primary"
              data-testid="btn-consent-submit"
            >
              동의하고 맞춤안내 조회
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
