'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup } from '@/components/OptionGroup'

type 과세연도 = '2024' | '2025'
type 소득종류 = '근로소득' | '사업소득' | '종합소득' | '전체'
type 사용용도 = '대출' | '비자' | '관공서제출' | '기타'
type Delivery = '온라인발급' | '전자문서지갑'

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [과세연도, set과세연도] = useState<과세연도>('2024')
  const [소득종류, set소득종류] = useState<소득종류>('전체')
  const [사용용도, set사용용도] = useState<사용용도>('관공서제출')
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

    const payload = {
      과세연도,
      소득종류,
      사용용도,
      delivery,
      copies,
      reason: reason || undefined,
    }

    try {
      const res = await fetch('/api/income-cert', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error ?? 'failed')
        setSubmitting(false)
        return
      }
      router.push('/minwon/income-cert/complete')
    } catch (err) {
      setError(String(err))
      setSubmitting(false)
    }
  }

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="income-cert-apply"
    >
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 소득금액증명 &gt; 발급 신청
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">소득금액증명 발급 신청</h1>

      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 신청인 정보</h2>
        <GovFormTable testId="section-applicant">
          <GovFormRow label="신청인">{persona.name}</GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 발급 정보</h2>
        <GovFormTable testId="section-info">
          <GovFormRow label="과세연도" required>
            <RadioGroup
              name="과세연도"
              value={과세연도}
              onChange={(v) => set과세연도(v as 과세연도)}
              testId="opt-과세연도"
              options={[
                { value: '2024', label: '2024년 귀속' },
                { value: '2025', label: '2025년 귀속' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="소득종류" required>
            <RadioGroup
              name="소득종류"
              value={소득종류}
              onChange={(v) => set소득종류(v as 소득종류)}
              testId="opt-소득종류"
              options={[
                { value: '전체', label: '전체' },
                { value: '근로소득', label: '근로소득' },
                { value: '사업소득', label: '사업소득' },
                { value: '종합소득', label: '종합소득' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="사용용도" required>
            <RadioGroup
              name="사용용도"
              value={사용용도}
              onChange={(v) => set사용용도(v as 사용용도)}
              testId="opt-사용용도"
              options={[
                { value: '대출', label: '대출' },
                { value: '비자', label: '비자 신청' },
                { value: '관공서제출', label: '관공서 제출' },
                { value: '기타', label: '기타' },
              ]}
            />
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">3. 수령방법 및 통수</h2>
        <GovFormTable testId="section-delivery">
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
            <input
              type="number"
              min={1}
              max={10}
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
              className="gov-input w-20"
              data-testid="input-copies"
            />
            <span className="ml-2 text-sm text-gov-subtle">통 (최대 10통)</span>
          </GovFormRow>
          <GovFormRow label="신청 사유 / 메모">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="예) 주택담보대출 심사용"
              className="gov-input w-full max-w-[480px]"
              data-testid="input-reason"
            />
          </GovFormRow>
        </GovFormTable>

        {error && (
          <div
            className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm"
            data-testid="apply-error"
          >
            {error}
          </div>
        )}

        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/income-cert" className="gov-btn-secondary">
            이전
          </a>
          <button
            type="submit"
            disabled={submitting}
            className="gov-btn-primary"
            data-testid="btn-submit-apply"
          >
            {submitting ? '신청 중...' : '신청하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
