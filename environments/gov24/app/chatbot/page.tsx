import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default function ChatbotPage() {
  return (
    <div className="mx-auto max-w-[820px] px-4 py-10" data-testid="chatbot-page">
      <nav className="text-[12px] text-gov-subtle mb-2">챗봇상담</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-3">정부24 챗봇 상담</h1>
      <p className="text-sm text-gov-subtle mb-6">
        AI 챗봇이 24시간 민원·보조금·이용방법 관련 문의에 답변해 드립니다.
        상담사 연결이 필요하면 평일 09:00 ~ 18:00 사이에 통합대표전화{' '}
        <b className="text-gov-ink">1588-2188</b>로 문의해 주세요.
      </p>
      <section className="border border-gov-line">
        <div className="border-b border-gov-line bg-[#F7F9FC] px-4 py-2 font-semibold text-gov-ink">
          AI 상담 챗봇
        </div>
        <div className="px-4 py-6 bg-white space-y-3 text-sm" data-testid="chat-area">
          <Bubble from="bot">
            안녕하세요. 정부24 AI 상담 챗봇입니다. 무엇을 도와드릴까요?
          </Bubble>
          <Bubble from="bot">
            아래 자주 묻는 질문을 선택하시거나, 메시지를 입력해 주세요.
          </Bubble>
          <ul className="flex flex-wrap gap-2 pt-2">
            <Quick>주민등록 등본 발급</Quick>
            <Quick>전입신고 처리기간</Quick>
            <Quick>여권 발급 수수료</Quick>
            <Quick>보조금24 이용방법</Quick>
            <Quick>진위확인 방법</Quick>
          </ul>
        </div>
        <div className="border-t border-gov-line px-4 py-3 bg-[#FAFBFD]">
          <form className="flex gap-2">
            <input
              type="text"
              placeholder="궁금하신 내용을 입력해 주세요"
              className="gov-input flex-1"
              data-testid="chat-input"
              disabled
            />
            <button type="button" className="gov-btn-primary" disabled>
              전송
            </button>
          </form>
          <div className="text-[11px] text-gov-subtle mt-1">
            ※ 현재 시범 운영 중입니다. 자세한 안내는{' '}
            <Link href="/faq" className="underline">FAQ</Link>를 참고해 주세요.
          </div>
        </div>
      </section>
    </div>
  )
}

function Bubble({ from, children }: { from: 'bot' | 'user'; children: React.ReactNode }) {
  return (
    <div className={`flex ${from === 'bot' ? 'justify-start' : 'justify-end'}`}>
      <div
        className={`max-w-[80%] px-3 py-2 text-[13px] ${
          from === 'bot' ? 'bg-gov-bg text-gov-ink' : 'bg-gov text-white'
        }`}
      >
        {children}
      </div>
    </div>
  )
}

function Quick({ children }: { children: React.ReactNode }) {
  return (
    <li className="inline-block border border-gov-line px-3 py-1.5 text-[12px] text-gov-ink bg-white cursor-pointer hover:border-gov">
      {children}
    </li>
  )
}
