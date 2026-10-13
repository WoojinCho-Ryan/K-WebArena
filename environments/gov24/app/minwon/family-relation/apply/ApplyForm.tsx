'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup, CheckboxItem } from '@/components/OptionGroup'

type 형태 = '일반' | '상세' | '특정'
type Delivery = '온라인발급' | '전자문서지갑'
type 특정대상 = '본인' | '배우자' | '부모' | '자녀'

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [형태, set형태] = useState<형태>('일반')
  const [delivery, setDelivery] = useState<Delivery>('온라인발급')
  const [copies, setCopies] = useState<number>(1)
  const [reason, setReason] = useState('')
  const [주민번호뒷자리, set주민번호뒷자리] = useState(false)
  const [과거가족관계포함, set과거가족관계포함] = useState(false)
  const [특정대상, set특정대상] = useState<특정대상>('본인')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)

    const payload = {
      형태,
      delivery,
      copies,
      reason: reason || undefined,
      주민번호뒷자리,
      과거가족관계포함: 형태 === '상세' ? 과거가족관계포함 : false,
      ...(형태 === '특정' && { 특정대상 }),
    }

    try {
      const res = await fetch('/api/family-relation', {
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
      router.push('/minwon/family-relation/complete')
    } catch (err) {
      setError(String(err))
      setSubmitting(false)
    }
  }

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="family-relation-apply"
    >
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 가족관계증명서 &gt; 발급 신청
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">
        가족관계증명서 발급 신청
      </h1>

      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 신청인 정보</h2>
        <GovFormTable testId="section-applicant">
          <GovFormRow label="신청인">
            {persona.name} · {persona.address.sido} {persona.address.sigungu}
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 증명서 종류 선택</h2>
        <GovFormTable testId="section-type">
          <GovFormRow label="발급 종류" required>
            <RadioGroup
              name="형태"
              value={형태}
              onChange={(v) => set형태(v as 형태)}
              testId="opt-형태"
              options={[
                { value: '일반', label: '일반 (현재 가족관계만)' },
                { value: '상세', label: '상세 (과거 가족관계 포함 가능)' },
                { value: '특정', label: '특정 (1인 지정 발급)' },
              ]}
            />
          </GovFormRow>
          {형태 === '특정' && (
            <GovFormRow label="특정 대상" required>
              <select
                value={특정대상}
                onChange={(e) => set특정대상(e.target.value as 특정대상)}
                className="gov-input w-[160px]"
                data-testid="select-특정대상"
              >
                <option value="본인">본인</option>
                <option value="배우자">배우자</option>
                <option value="부모">부모</option>
                <option value="자녀">자녀</option>
              </select>
            </GovFormRow>
          )}
          {형태 === '상세' && (
            <GovFormRow label="과거 가족관계">
              <CheckboxItem
                name="과거가족관계포함"
                label="과거 가족관계 사항 포함"
                checked={과거가족관계포함}
                onChange={set과거가족관계포함}
                testId="chk-과거가족관계포함"
              />
            </GovFormRow>
          )}
        </GovFormTable>

        <h2 className="gov-section">3. 표시 옵션</h2>
        <GovFormTable testId="section-options">
          <GovFormRow label="주민등록번호 뒷자리">
            <CheckboxItem
              name="주민번호뒷자리"
              label="가족구성원 주민등록번호 뒷자리 표시 (기본: 미표시)"
              checked={주민번호뒷자리}
              onChange={set주민번호뒷자리}
              testId="chk-주민번호뒷자리"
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
        </GovFormTable>

        <h2 className="gov-section">4. 발급 통수 및 사유</h2>
        <GovFormTable testId="section-meta">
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
          <GovFormRow label="신청 사유 / 용도">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="예) 은행 제출용, 학교 제출용"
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
          <a href="/minwon/family-relation" className="gov-btn-secondary">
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
