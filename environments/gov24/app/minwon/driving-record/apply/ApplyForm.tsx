'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup } from '@/components/OptionGroup'

type 언어 = '국문' | '영문'
type 사용목적 = '비자' | '보험' | '취업' | '기타'
type Delivery = '온라인발급' | '전자문서지갑'

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [언어, set언어] = useState<언어>('국문')
  const [사용목적, set사용목적] = useState<사용목적>('보험')
  const [delivery, setDelivery] = useState<Delivery>('온라인발급')
  const [copies, setCopies] = useState<number>(1)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true); setError(null)
    const payload = { 언어, 사용목적, delivery, copies, reason: reason || undefined }
    try {
      const res = await fetch('/api/driving-record', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) { setError(data?.error ?? 'failed'); setSubmitting(false); return }
      router.push('/minwon/driving-record/complete')
    } catch (err) { setError(String(err)); setSubmitting(false) }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="driving-record-apply">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 운전경력증명서 &gt; 발급 신청</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">운전경력증명서 발급 신청</h1>
      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 신청인 정보</h2>
        <GovFormTable testId="section-applicant">
          <GovFormRow label="신청인">{persona.name}</GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 증명서 정보</h2>
        <GovFormTable testId="section-info">
          <GovFormRow label="언어" required>
            <RadioGroup
              name="언어" value={언어} onChange={(v) => set언어(v as 언어)} testId="opt-언어"
              options={[
                { value: '국문', label: '국문' },
                { value: '영문', label: '영문 (English)' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="사용목적" required>
            <RadioGroup
              name="사용목적" value={사용목적} onChange={(v) => set사용목적(v as 사용목적)} testId="opt-사용목적"
              options={[
                { value: '비자', label: '비자 신청' },
                { value: '보험', label: '보험 가입' },
                { value: '취업', label: '취업' },
                { value: '기타', label: '기타' },
              ]}
            />
          </GovFormRow>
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
          <GovFormRow label="신청 사유">
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} className="gov-input w-full max-w-[480px]" data-testid="input-reason" />
          </GovFormRow>
        </GovFormTable>

        {error && <div className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm">{error}</div>}
        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/driving-record" className="gov-btn-secondary">이전</a>
          <button type="submit" disabled={submitting} className="gov-btn-primary" data-testid="btn-submit-apply">
            {submitting ? '신청 중...' : '신청하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
