'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup, CheckboxItem } from '@/components/OptionGroup'

type 종류 = '일반' | '관용' | '외교관'
type 발급구분 = '신규' | '재발급' | '분실재발급'
type 면수 = '58면' | '26면'
type 유효기간 = '10년' | '5년' | '단수'

function defaultRoman(name: string): string {
  const map: Record<string, string> = {
    김민준: 'KIM MINJUN',
    이서연: 'LEE SEOYEON',
    박정자: 'PARK JEONGJA',
    최영호: 'CHOI YOUNGHO',
    정수진: 'JEONG SUJIN',
  }
  return map[name] ?? name
}

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const [종류, set종류] = useState<종류>('일반')
  const [발급구분, set발급구분] = useState<발급구분>('신규')
  const [면수, set면수] = useState<면수>('58면')
  const [유효기간, set유효기간] = useState<유효기간>('10년')
  const [영문이름, set영문이름] = useState(defaultRoman(persona.name))
  const [수령기관, set수령기관] = useState(`${persona.address.sigungu}청`)
  const [긴급발급, set긴급발급] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true); setError(null)
    const payload = { 종류, 발급구분, 면수, 유효기간, 영문이름, 수령기관, 긴급발급 }
    try {
      const res = await fetch('/api/passport', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) { setError(data?.error ?? 'failed'); setSubmitting(false); return }
      router.push('/minwon/passport/complete')
    } catch (err) { setError(String(err)); setSubmitting(false) }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="passport-apply">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 여권 발급 &gt; 신청</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">여권 발급 신청</h1>
      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 신청인 정보</h2>
        <GovFormTable testId="section-applicant">
          <GovFormRow label="성명">{persona.name}</GovFormRow>
          <GovFormRow label="생년월일">{persona.birth}</GovFormRow>
          <GovFormRow label="영문 성명" required>
            <input type="text" value={영문이름} onChange={(e) => set영문이름(e.target.value.toUpperCase())} className="gov-input w-[320px]" data-testid="input-영문이름" />
            <div className="text-[12px] text-gov-subtle mt-1">※ 한 번 발급된 영문 성명은 원칙적으로 변경 불가.</div>
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 여권 종류 및 발급 구분</h2>
        <GovFormTable testId="section-type">
          <GovFormRow label="여권 종류" required>
            <RadioGroup
              name="종류" value={종류} onChange={(v) => set종류(v as 종류)} testId="opt-종류"
              options={[
                { value: '일반', label: '일반여권' },
                { value: '관용', label: '관용여권' },
                { value: '외교관', label: '외교관여권' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="발급 구분" required>
            <RadioGroup
              name="발급구분" value={발급구분} onChange={(v) => set발급구분(v as 발급구분)} testId="opt-발급구분"
              options={[
                { value: '신규', label: '신규 발급' },
                { value: '재발급', label: '재발급 (기간만료 등)' },
                { value: '분실재발급', label: '분실 재발급' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="면수" required>
            <RadioGroup
              name="면수" value={면수} onChange={(v) => set면수(v as 면수)} testId="opt-면수"
              options={[
                { value: '58면', label: '58면 (53,000원)' },
                { value: '26면', label: '26면 (50,000원)' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="유효기간" required>
            <RadioGroup
              name="유효기간" value={유효기간} onChange={(v) => set유효기간(v as 유효기간)} testId="opt-유효기간"
              options={[
                { value: '10년', label: '10년 복수여권' },
                { value: '5년', label: '5년 복수여권 (미성년)' },
                { value: '단수', label: '단수여권 (1년 1회, 20,000원)' },
              ]}
            />
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">3. 수령 정보</h2>
        <GovFormTable testId="section-pickup">
          <GovFormRow label="수령기관" required>
            <input type="text" value={수령기관} onChange={(e) => set수령기관(e.target.value)} className="gov-input w-[320px]" data-testid="input-수령기관" placeholder="예) 관악구청" />
          </GovFormRow>
          <GovFormRow label="긴급 발급">
            <CheckboxItem
              name="긴급발급" label="긴급 발급 신청 (추가 수수료 발생, 정당한 사유 있을 시)"
              checked={긴급발급} onChange={set긴급발급} testId="chk-긴급발급"
            />
          </GovFormRow>
        </GovFormTable>

        {error && <div className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm">{error}</div>}
        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/passport" className="gov-btn-secondary">이전</a>
          <button type="submit" disabled={submitting} className="gov-btn-primary" data-testid="btn-submit-apply">
            {submitting ? '신청 중...' : '신청하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
