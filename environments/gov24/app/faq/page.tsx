import Link from 'next/link'

export const dynamic = 'force-dynamic'

const FAQ_CATEGORIES = ['전체', '회원·인증', '발급·신청', '보조금24', '결제·수수료'] as const

const FAQS = [
  {
    cat: '발급·신청',
    q: '주민등록표 등본·초본은 어떻게 발급받나요?',
    a: '정부24 메인에서 "주민등록표 등본(초본)"을 클릭한 후, 간편인증 또는 공동·금융인증서로 본인확인 → 옵션 선택 → 발급하기 순으로 진행하면 됩니다. 인터넷 발급은 무료이며 즉시 출력됩니다.',
  },
  {
    cat: '발급·신청',
    q: '전입신고는 며칠 이내에 해야 하나요?',
    a: '주민등록법에 따라 이사한 날부터 14일 이내에 신고해야 하며, 정당한 사유 없이 신고하지 않을 경우 5만원 이하의 과태료가 부과됩니다.',
  },
  {
    cat: '회원·인증',
    q: '간편인증과 공동·금융인증서의 차이는 무엇인가요?',
    a: '간편인증은 별도 인증서 설치 없이 카카오·네이버·PASS 등 인증기관 앱으로 본인확인할 수 있어 편리합니다. 공동·금융인증서는 별도 모듈 설치가 필요하지만 일부 고위험 업무에서는 사용이 권장됩니다.',
  },
  {
    cat: '회원·인증',
    q: '비회원도 정부24를 이용할 수 있나요?',
    a: '일부 검색·안내 서비스는 비회원도 이용할 수 있으나, 본인확인이 필요한 발급·신청은 회원가입 또는 간편인증을 거쳐야 합니다.',
  },
  {
    cat: '보조금24',
    q: '보조금24에서 안내하는 혜택은 어떻게 산출되나요?',
    a: '본인이 동의한 행정정보 연계 결과를 바탕으로, 거주지·소득·가구상황 등 자격 요건과 매칭되는 정부·지자체 보조금을 자동 산출하여 안내합니다.',
  },
  {
    cat: '보조금24',
    q: '맞춤안내 결과가 실제 신청 가능 여부와 다를 수 있나요?',
    a: '안내 결과는 행정정보 연계 시점의 자격을 기준으로 한 것이며, 실제 신청 시 별도 자격 심사가 진행되어 결과가 달라질 수 있습니다.',
  },
  {
    cat: '결제·수수료',
    q: '인터넷 발급 시 수수료가 발생하나요?',
    a: '주민등록표 등본·초본, 가족관계증명서 등 대부분의 증명서는 인터넷 발급 시 수수료가 면제됩니다. 단, 여권 발급 등 일부 서비스는 별도 수수료가 부과됩니다.',
  },
  {
    cat: '발급·신청',
    q: '발급받은 문서의 진위는 어떻게 확인하나요?',
    a: '메인 메뉴의 "사실/진위확인"에서 문서 하단의 문서확인번호를 입력하면 발급기관·발급일자와의 일치 여부를 확인할 수 있습니다.',
  },
  {
    cat: '결제·수수료',
    q: '여권 발급 수수료는 얼마인가요?',
    a: '전자여권 58면 53,000원, 26면 50,000원이며, 단수여권은 20,000원입니다. 만 18세 미만은 25,000~45,000원으로 할인됩니다.',
  },
]

export default function FaqPage({
  searchParams,
}: {
  searchParams?: { cat?: string }
}) {
  const cat = searchParams?.cat ?? '전체'
  const filtered = cat === '전체' ? FAQS : FAQS.filter((f) => f.cat === cat)

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8" data-testid="faq-page">
      <nav className="text-[12px] text-gov-subtle mb-2">자주 묻는 질문</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-2">자주 묻는 질문 (FAQ)</h1>
      <p className="text-sm text-gov-subtle mb-6">
        궁금하신 내용을 카테고리별로 확인하실 수 있습니다. 검색해도 답이 보이지
        않으면 통합대표전화 <b className="text-gov-ink">1588-2188</b>로
        문의해 주세요.
      </p>

      <ul className="flex border-b border-gov-line mb-4 text-sm" data-testid="faq-cats">
        {FAQ_CATEGORIES.map((c) => (
          <li key={c}>
            <Link
              href={c === '전체' ? '/faq' : `/faq?cat=${encodeURIComponent(c)}`}
              data-testid={`faq-cat-${c}`}
              className={`block px-4 py-2 border-b-2 ${
                cat === c
                  ? 'border-gov text-gov font-semibold'
                  : 'border-transparent text-gov-subtle'
              }`}
            >
              {c}
            </Link>
          </li>
        ))}
      </ul>

      <ul className="border-t border-gov" data-testid="faq-list">
        {filtered.map((f, i) => (
          <li
            key={i}
            className="border-b border-gov-line"
            data-testid={`faq-item-${i}`}
          >
            <details className="group">
              <summary className="cursor-pointer px-4 py-4 flex gap-3 items-start hover:bg-gov-bg">
                <span className="text-gov font-bold shrink-0">Q.</span>
                <span className="flex-1 text-gov-ink font-medium">{f.q}</span>
                <span className="text-gov-subtle text-[12px] shrink-0">
                  {f.cat}
                </span>
              </summary>
              <div className="px-4 py-4 bg-[#FAFBFD] border-t border-gov-line flex gap-3">
                <span className="text-gov-warn font-bold shrink-0">A.</span>
                <p className="text-sm text-gov-ink leading-relaxed">{f.a}</p>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  )
}
