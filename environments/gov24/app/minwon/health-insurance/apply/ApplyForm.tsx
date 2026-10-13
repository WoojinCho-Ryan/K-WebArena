'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup } from '@/components/OptionGroup'

type 자격유형 = '직장가입자' | '지역가입자' | '피부양자'
type 용도 = '회사제출' | '비자' | '대출' | '기타'
type Delivery = '온라인발급' | '전자문서지갑'

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [가입자, set가입자] = useState(persona.name)
  const defaultQual: 자격유형 = persona.qualifications.고용보험가입 ? '직장가입자' : '지역가입자'
  const [자격유형, set자격유형] = useState<자격유형>(defaultQual)
  const [사용용도, set사용용도] = useState<용도>('회사제출')
  const [delivery, setDelivery] = useState<Delivery>('온라인발급')
  const [copies, setCopies] = useState<number>(1)
  const [reason, setReason] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)
    const payload = { 가입자, 자격유형, 사용용도, delivery, copies, reason: reason || undefined }
    try {
      const res = await fetch('/api/health-insurance', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) { setError(data?.error ?? 'failed'); setSubmitting(false); return }
      router.push('/minwon/health-insurance/complete')
    } catch (err) {
      setError(String(err)); setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="health-insurance-apply">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 건강보험 자격확인서 &gt; 발급 신청</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">건강보험 자격확인서 발급 신청</h1>
      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 가입자 선택</h2>
        <GovFormTable testId="section-가입자">
          <GovFormRow label="가입자" required>
            <select value={가입자} onChange={(e) => set가입자(e.target.value)} className="gov-input w-[200px]" data-testid="select-가입자">
              {persona.household.members.map((m) => (
                <option key={m.name} value={m.name}>{m.relation} · {m.name}</option>
              ))}
            </select>
          </GovFormRow>
          <GovFormRow label="자격 유형" required>
            <RadioGroup
              name="자격유형"
              value={자격유형}
              onChange={(v) => set자격유형(v as 자격유형)}
              testId="opt-자격유형"
              options={[
                { value: '직장가입자', label: '직장가입자' },
                { value: '지역가입자', label: '지역가입자' },
                { value: '피부양자', label: '피부양자' },
              ]}
            />
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 발급 정보</h2>
        <GovFormTable testId="section-info">
          <GovFormRow label="사용용도" required>
            <RadioGroup
              name="사용용도"
              value={사용용도}
              onChange={(v) => set사용용도(v as 용도)}
              testId="opt-사용용도"
              options={[
                { value: '회사제출', label: '회사 제출' },
                { value: '비자', label: '비자' },
                { value: '대출', label: '대출' },
                { value: '기타', label: '기타' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="수령방법" required>
            <RadioGroup
              name="delivery"
              value={delivery}
              onChange={(v) => setDelivery(v as Delivery)}
              testId="opt-delivery"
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
          <GovFormRow label="신청 사유 / 메모">
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} className="gov-input w-full max-w-[480px]" data-testid="input-reason" />
          </GovFormRow>
        </GovFormTable>

        {error && <div className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm">{error}</div>}
        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/health-insurance" className="gov-btn-secondary">이전</a>
          <button type="submit" disabled={submitting} className="gov-btn-primary" data-testid="btn-submit-apply">
            {submitting ? '신청 중...' : '신청하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
