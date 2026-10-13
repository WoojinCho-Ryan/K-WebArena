'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup } from '@/components/OptionGroup'

type 성별 = '남' | '여'
type 출생장소 = '병원' | '자택' | '기타'
type 신고인구분 = '부' | '모' | '기타친족'

function defaultParents(persona: Persona): { 부: string; 모: string } {
  const spouse = persona.household.members.find((m) => m.relation === '배우자')
  // 페르소나가 부모인 경우, 본인+배우자가 새 아이의 부·모.
  return persona.qualifications.다자녀 || persona.qualifications.임산부
    ? { 부: spouse?.name ?? persona.name, 모: persona.name }
    : { 부: persona.name, 모: spouse?.name ?? '' }
}

export default function ApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const def = defaultParents(persona)
  const [이름, set이름] = useState('')
  const [생년월일, set생년월일] = useState('2026-06-01')
  const [성별, set성별] = useState<성별>('남')
  const [출생장소, set출생장소] = useState<출생장소>('병원')
  const [부성명, set부성명] = useState(def.부)
  const [모성명, set모성명] = useState(def.모)
  const [신고인구분, set신고인구분] = useState<신고인구분>('부')
  const [신고인성명, set신고인성명] = useState(persona.name)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true); setError(null)
    const payload = {
      출생아: { 이름, 생년월일, 성별, 출생장소 },
      부성명, 모성명, 신고인구분, 신고인성명,
    }
    try {
      const res = await fetch('/api/birth', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) { setError(data?.error ?? 'failed'); setSubmitting(false); return }
      router.push('/minwon/birth/complete')
    } catch (err) { setError(String(err)); setSubmitting(false) }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="birth-apply">
      <nav className="text-[12px] text-gov-subtle mb-2">민원서비스 &gt; 출생신고 &gt; 신고서 작성</nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">출생신고서 작성</h1>
      <form onSubmit={handleSubmit} data-testid="apply-form">
        <h2 className="gov-section">1. 출생아 정보</h2>
        <GovFormTable testId="section-baby">
          <GovFormRow label="이름" required>
            <input type="text" value={이름} onChange={(e) => set이름(e.target.value)} placeholder="예) 홍길동" className="gov-input w-[280px]" data-testid="input-이름" />
          </GovFormRow>
          <GovFormRow label="생년월일" required>
            <input type="date" value={생년월일} onChange={(e) => set생년월일(e.target.value)} className="gov-input w-[200px]" data-testid="input-생년월일" />
          </GovFormRow>
          <GovFormRow label="성별" required>
            <RadioGroup
              name="성별" value={성별} onChange={(v) => set성별(v as 성별)} testId="opt-성별"
              options={[{ value: '남', label: '남' }, { value: '여', label: '여' }]}
            />
          </GovFormRow>
          <GovFormRow label="출생장소" required>
            <RadioGroup
              name="출생장소" value={출생장소} onChange={(v) => set출생장소(v as 출생장소)} testId="opt-출생장소"
              options={[
                { value: '병원', label: '병원' },
                { value: '자택', label: '자택' },
                { value: '기타', label: '기타' },
              ]}
            />
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">2. 부·모 정보</h2>
        <GovFormTable testId="section-parents">
          <GovFormRow label="부 성명" required>
            <input type="text" value={부성명} onChange={(e) => set부성명(e.target.value)} className="gov-input w-[240px]" data-testid="input-부성명" />
          </GovFormRow>
          <GovFormRow label="모 성명" required>
            <input type="text" value={모성명} onChange={(e) => set모성명(e.target.value)} className="gov-input w-[240px]" data-testid="input-모성명" />
          </GovFormRow>
        </GovFormTable>

        <h2 className="gov-section">3. 신고인 정보</h2>
        <GovFormTable testId="section-reporter">
          <GovFormRow label="신고인 구분" required>
            <RadioGroup
              name="신고인구분" value={신고인구분} onChange={(v) => set신고인구분(v as 신고인구분)} testId="opt-신고인구분"
              options={[
                { value: '부', label: '부' },
                { value: '모', label: '모' },
                { value: '기타친족', label: '기타 친족' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="신고인 성명" required>
            <input type="text" value={신고인성명} onChange={(e) => set신고인성명(e.target.value)} className="gov-input w-[240px]" data-testid="input-신고인성명" />
          </GovFormRow>
        </GovFormTable>

        {error && <div className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm">{error}</div>}
        <div className="mt-8 flex justify-end gap-2">
          <a href="/minwon/birth" className="gov-btn-secondary">이전</a>
          <button type="submit" disabled={submitting} className="gov-btn-primary" data-testid="btn-submit-apply">
            {submitting ? '신고 중...' : '신고하기'}
          </button>
        </div>
      </form>
    </div>
  )
}
