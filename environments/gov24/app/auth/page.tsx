'use client'

import { useState } from 'react'

const PROVIDERS = [
  { id: 'kakao', label: '카카오' },
  { id: 'naver', label: '네이버' },
  { id: 'pass', label: 'PASS' },
  { id: 'kb', label: 'KB모바일' },
  { id: 'payco', label: '페이코' },
  { id: 'samsung', label: '삼성패스' },
]

export default function AuthPage({
  searchParams,
}: {
  searchParams?: { returnTo?: string }
}) {
  const returnTo = searchParams?.returnTo ?? '/'
  const [tab, setTab] = useState<'simple' | 'cert'>('simple')

  return (
    <div className="mx-auto max-w-[720px] px-4 py-10">
      <h1 className="text-2xl font-bold text-gov-ink mb-2">로그인</h1>
      <p className="text-gov-subtle mb-6 text-sm">
        본인확인을 위해 인증 수단을 선택해 주세요.
      </p>

      <div
        className="flex border-b border-gov-line"
        role="tablist"
        data-testid="auth-tabs"
      >
        <button
          role="tab"
          aria-selected={tab === 'simple'}
          onClick={() => setTab('simple')}
          data-testid="tab-simple"
          className={`px-5 py-2.5 font-semibold border-b-2 ${
            tab === 'simple'
              ? 'border-gov text-gov'
              : 'border-transparent text-gov-subtle'
          }`}
        >
          간편인증
        </button>
        <button
          role="tab"
          aria-selected={tab === 'cert'}
          onClick={() => setTab('cert')}
          data-testid="tab-cert"
          className={`px-5 py-2.5 font-semibold border-b-2 ${
            tab === 'cert'
              ? 'border-gov text-gov'
              : 'border-transparent text-gov-subtle'
          }`}
        >
          공동·금융 인증서
        </button>
      </div>

      {tab === 'simple' ? (
        <div className="py-6">
          <p className="text-sm text-gov-ink mb-4">
            아래 인증기관 중 하나를 선택하여 본인확인을 진행해 주세요.
          </p>
          <div
            className="grid grid-cols-3 gap-3"
            data-testid="simple-providers"
          >
            {PROVIDERS.map((p) => (
              <form
                key={p.id}
                method="POST"
                action="/api/auth/login"
                className="contents"
              >
                <input type="hidden" name="provider" value={p.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <button
                  type="submit"
                  data-testid={`provider-${p.id}`}
                  className="border border-gov-line rounded-sm py-4 text-sm hover:border-gov hover:bg-gov-bg font-medium"
                >
                  {p.label}
                </button>
              </form>
            ))}
          </div>
          <div className="mt-4 text-[12px] text-gov-subtle">
            ※ 이용 중인 인증기관이 없으신가요? 위 인증기관 앱을 설치한 후
            진행해 주세요.
          </div>
        </div>
      ) : (
        <div className="py-6">
          <div className="border border-gov-line p-6 text-center text-sm text-gov-subtle">
            공동·금융인증서를 이용하시려면 사전에 인증서 모듈을 설치하셔야
            합니다.
            <br />
            보다 간편한 <span className="text-gov-ink">간편인증</span> 이용을
            권장합니다.
          </div>
        </div>
      )}
    </div>
  )
}
