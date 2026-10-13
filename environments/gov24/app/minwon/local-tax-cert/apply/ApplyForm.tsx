'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup, CheckboxItem } from '@/components/OptionGroup'

type 사용용도 = '입찰' | '대출' | '비자' | '기타'
type Delivery = '온라인발급' | '전자문서지갑'

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [사용용도, set사용용도] = useState<사용용도>('대출')
  const [유효기간연장, set유효기간연장] = useState(false)
  const [연장사유, set연장사유] = useState('')
  const [delivery, setDelivery] = useState<Delivery>('온라인발급')
  const [copies, setCopies] = useState<number>(1)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    if (유효기간연장 && !연장사유.trim()) { setError('유효기간 연장 시 사유 입력 필요'); return }
    setSubmitting(true); setError(null)
    const payload = {
      사용용도, 유효기간연장,
      연장사유: 유효기간연장 ? 연장사유 : undefined,
      delivery, copies, reason: reason || undefined,
    }
    try {
      const res = await fetch('/api/local-tax-cert', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) { setError(data?.error ?? 'failed'); setSubmitting(false); return }
      router.push('/minwon/local-tax-cert/complete')
    } catch (err) { setError(String(err)); setSubmitting(false) }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="local-tax-cert-apply">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 지방세 납세증명서 &gt; 발급 신청</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">지방세 납세증명서 발급 신청</h1>
      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 신청인 정보</h2>
        <GovFormTable testId="section-applicant">
          <GovFormRow label="신청인">{persona.name}</GovFormRow>
          <GovFormRow label="과세지자체">{persona.address.sido} {persona.address.sigungu}</GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 발급 정보</h2>
        <GovFormTable testId="section-info">
          <GovFormRow label="사용용도" required>
            <RadioGroup
              name="사용용도" value={사용용도} onChange={(v) => set사용용도(v as 사용용도)} testId="opt-사용용도"
              options={[
                { value: '입찰', label: '입찰' },
                { value: '대출', label: '대출' },
                { value: '비자', label: '비자' },
                { value: '기타', label: '기타' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="유효기간 연장">
            <CheckboxItem
              name="유효기간연장" label="기본 30일을 초과하는 유효기간으로 발급"
              checked={유효기간연장} onChange={set유효기간연장} testId="chk-유효기간연장"
            />
          </GovFormRow>
          {유효기간연장 && (
            <GovFormRow label="연장 사유" required>
              <input type="text" value={연장사유} onChange={(e) => set연장사유(e.target.value)} placeholder="예) 제출처에서 90일 유효 요구" className="gov-input w-full max-w-[480px]" data-testid="input-연장사유" />
            </GovFormRow>
          )}
          <GovFormRow label="수령방법" required>
            <RadioGroup
              name="delivery" value={delivery} onChange={(v) => setDelivery(v as Delivery)} testId="opt-delivery"
              options={[
                { value: '온라인발급', label: '온라인발급(본인출력)' },
                { value: '전자문서지갑', label: '전자문서지갑' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="발급 통수" required>
            <input type="number" min={1} max={10} value={copies} onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))} className="gov-input w-20" data-testid="input-copies" />
            <span className="ml-2 text-sm text-gov-subtle">통 (최대 10통)</span>
          </GovFormRow>
          <GovFormRow label="신청 메모">
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} className="gov-input w-full max-w-[480px]" data-testid="input-reason" />
          </GovFormRow>
        </GovFormTable>

        {error && <div className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm">{error}</div>}
        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/local-tax-cert" className="gov-btn-secondary">이전</a>
          <button type="submit" disabled={submitting} className="gov-btn-primary" data-testid="btn-submit-apply">
            {submitting ? '신청 중...' : '신청하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
