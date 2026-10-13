import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="guide-page">
      <nav className="text-[12px] text-gov-subtle mb-2">이용방법</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">정부24 이용방법</h1>

      <section className="mb-8">
        <h2 className="gov-section">1. 회원가입 및 본인확인</h2>
        <div className="border border-gov-line p-5 bg-white text-sm leading-relaxed">
          정부24는 별도의 회원가입 없이도{' '}
          <b className="text-gov">간편인증</b>으로 본인확인 후 대부분의 민원을
          이용하실 수 있습니다. 간편인증은 카카오·네이버·PASS·KB모바일·페이코·
          삼성패스 중 본인이 보유한 인증기관을 선택하여 진행합니다. 공동·금융
          인증서를 보유하신 경우 해당 탭에서 이용하실 수 있으며, 별도의 인증서
          모듈 설치가 필요합니다.
        </div>
      </section>

      <section className="mb-8">
        <h2 className="gov-section">2. 민원·증명서 발급 절차</h2>
        <ol className="border border-gov-line text-sm">
          <Step
            n={1}
            title="민원 선택"
            body="정부24 홈 또는 민원서비스 메뉴에서 원하시는 민원을 선택합니다."
          />
          <Step
            n={2}
            title="본인확인"
            body="간편인증 또는 공동·금융인증서로 본인확인을 진행합니다."
          />
          <Step
            n={3}
            title="옵션 선택"
            body="발급 종류·통수·수령방법 등을 선택합니다. 옵션에 따라 발급 문서의 내용이 달라집니다."
          />
          <Step
            n={4}
            title="신청·발급"
            body="신청하기를 누르면 즉시 발급되며, 발급 문서 하단의 문서확인번호로 진위확인이 가능합니다."
          />
        </ol>
      </section>

      <section className="mb-8">
        <h2 className="gov-section">3. 보조금24 이용</h2>
        <div className="border border-gov-line p-5 bg-white text-sm leading-relaxed">
          <p className="mb-2">
            보조금24는 본인의 자격에 맞는 정부·지자체 보조금을 한 번에 안내해
            드리는 서비스입니다.
          </p>
          <ol className="list-decimal list-inside space-y-1 text-gov-subtle">
            <li>본인확인 후 보조금24 진입</li>
            <li>자격정보 연계 및 자녀정보 활용에 동의</li>
            <li>맞춤안내 결과에서 받을 수 있는 혜택 확인</li>
            <li>관심 있는 사업의 상세 안내·신청</li>
          </ol>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="gov-section">4. 자주 묻는 질문</h2>
        <Link href="/faq" className="gov-btn-secondary text-sm">
          FAQ 이동
        </Link>
      </section>

      <section className="border border-gov-line bg-gov-bg p-5">
        <div className="font-semibold text-gov-ink mb-1">
          상담이 필요하신가요?
        </div>
        <div className="text-sm text-gov-ink">
          통합대표전화{' '}
          <span className="text-xl font-extrabold">1588-2188</span> 또는{' '}
          <Link href="/chatbot" className="underline text-gov">
            챗봇 상담
          </Link>
          을 이용해 주세요. (운영시간: 평일 09:00 ~ 18:00)
        </div>
      </section>
    </div>
  )
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className="flex border-b border-gov-line last:border-b-0">
      <div className="w-[60px] shrink-0 bg-gov text-white text-2xl font-bold flex items-center justify-center">
        {n}
      </div>
      <div className="flex-1 px-4 py-3">
        <div className="font-semibold text-gov-ink mb-0.5">{title}</div>
        <div className="text-sm text-gov-subtle">{body}</div>
      </div>
    </li>
  )
}
