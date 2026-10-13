'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [본인성명] = useState(persona.name)
  const [배우자성명, set배우자성명] = useState('')
  const [배우자주민번호, set배우자주민번호] = useState('')
  const [증인1성명, set증인1성명] = useState('')
  const [증인2성명, set증인2성명] = useState('')
  const [등록기준지, set등록기준지] = useState(
    `${persona.address.sido} ${persona.address.sigungu} ${persona.address.road}`,
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true); setError(null)
    const payload = {
      본인성명, 배우자성명, 배우자주민번호,
      증인1성명, 증인2성명, 등록기준지,
    }
    try {
      const res = await fetch('/api/marriage', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) { setError(data?.error ?? 'failed'); setSubmitting(false); return }
      router.push('/minwon/marriage/complete')
    } catch (err) { setError(String(err)); setSubmitting(false) }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="marriage-apply">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 혼인신고 &gt; 신고서 작성</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">혼인신고서 작성</h1>
      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 당사자 정보</h2>
        <GovFormTable testId="section-parties">
          <GovFormRow label="본인 성명">{본인성명}</GovFormRow>
          <GovFormRow label="배우자 성명" required>
            <input type="text" value={배우자성명} onChange={(e) => set배우자성명(e.target.value)} placeholder="예) 김아무개" className="gov-input w-[240px]" data-testid="input-배우자성명" />
          </GovFormRow>
          <GovFormRow label="배우자 주민번호" required>
            <input type="text" value={배우자주민번호} onChange={(e) => set배우자주민번호(e.target.value)} placeholder="예) 900101-1234567" className="gov-input w-[200px]" data-testid="input-배우자주민번호" />
            <div className="text-[12px] text-gov-subtle mt-1">※ 형식: 6자리-7자리</div>
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 증인 정보</h2>
        <GovFormTable testId="section-witnesses">
          <GovFormRow label="증인 1 성명" required>
            <input type="text" value={증인1성명} onChange={(e) => set증인1성명(e.target.value)} placeholder="성년 증인 1" className="gov-input w-[240px]" data-testid="input-증인1성명" />
          </GovFormRow>
          <GovFormRow label="증인 2 성명" required>
            <input type="text" value={증인2성명} onChange={(e) => set증인2성명(e.target.value)} placeholder="성년 증인 2" className="gov-input w-[240px]" data-testid="input-증인2성명" />
          </GovFormRow>
          <GovFormRow label="등록기준지" required>
            <input type="text" value={등록기준지} onChange={(e) => set등록기준지(e.target.value)} className="gov-input w-full max-w-[480px]" data-testid="input-등록기준지" />
          </GovFormRow>
        </GovFormTable>

        {error && <div className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm">{error}</div>}
        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/marriage" className="gov-btn-secondary">이전</a>
          <button type="submit" disabled={submitting} className="gov-btn-primary" data-testid="btn-submit-apply">
            {submitting ? '신고 중...' : '신고하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
