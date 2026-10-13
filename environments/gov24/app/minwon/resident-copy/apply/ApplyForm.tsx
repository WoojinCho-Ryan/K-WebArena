'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Persona } from '@/lib/personas'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup, CheckboxItem } from '@/components/OptionGroup'

type DocType = '등본' | '초본'
type 형태 = '발급' | '열람'
type Delivery = '온라인발급' | '전자문서지갑'
type PastRange = 'none' | 'recent' | 'all'

export default function ResidentCopyApplyForm({ persona }: { persona: Persona }) {
  const router = useRouter()
  const addressDefaultId = 'cur'
  const [selectedAddress, setSelectedAddress] = useState(addressDefaultId)
  const [docType, setDocType] = useState<DocType>('등본')
  const [형태, set형태] = useState<형태>('발급')
  const [delivery, setDelivery] = useState<Delivery>('온라인발급')
  const [copies, setCopies] = useState<number>(1)
  const [reason, setReason] = useState<string>('')

  // 등본 옵션 (실제 정부24 기본값 = "최소 노출")
  const [세대주세대원표시, set세대주세대원표시] = useState(true)
  const [세대구성사유일자, set세대구성사유일자] = useState(false)
  const [세대원주민번호뒷자리, set세대원주민번호뒷자리] = useState(false)
  const [전입일변동, set전입일변동] = useState(false)
  const [주소변경이력, set주소변경이력] = useState(false)
  const [동거인, set동거인] = useState(false)
  const [상세주소, set상세주소] = useState(true)

  // 초본 옵션
  const [과거주소변동, set과거주소변동] = useState<PastRange>('none')
  const [세대주관계, set세대주관계] = useState(false)
  const [병역사항, set병역사항] = useState(false)
  const [본인주민번호뒷자리, set본인주민번호뒷자리] = useState(false)
  const [이름주민번호변경, set이름주민번호변경] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)

    const payload =
      docType === '등본'
        ? {
            docType,
            형태,
            delivery,
            copies,
            reason: reason || undefined,
            세대주세대원표시,
            세대구성사유일자,
            세대원주민번호뒷자리,
            전입일변동일변동사유: 전입일변동,
            주소변경이력,
            동거인,
            상세주소,
          }
        : {
            docType,
            형태,
            delivery,
            copies,
            reason: reason || undefined,
            과거주소변동,
            세대주관계,
            병역사항,
            주민번호뒷자리: 본인주민번호뒷자리,
            이름주민번호변경,
          }

    try {
      const res = await fetch('/api/resident-copy', {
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
      router.push('/minwon/resident-copy/complete')
    } catch (err) {
      setError(String(err))
      setSubmitting(false)
    }
  }

  return (
    <div
      className="mx-auto max-w-[980px] px-4 py-8"
      data-testid="resident-copy-apply"
    >
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 주민등록표 등본·초본 &gt; 발급 신청
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">
        주민등록표 {docType} 발급 신청
      </h1>

      <form onSubmit={handleSubmit} data-testid="apply-form">
        {/* 1. 주민등록상 주소 확인 */}
        <h2 className="gov-section">1. 주민등록상 주소 확인</h2>
        <GovFormTable testId="section-address">
          <GovFormRow label="주소" required>
            <RadioGroup
              name="address"
              value={selectedAddress}
              onChange={setSelectedAddress}
              testId="opt-address"
              options={[
                {
                  value: 'cur',
                  label: `${persona.address.sido} ${persona.address.sigungu} ${persona.address.road} ${persona.address.detail}`,
                },
              ]}
            />
            <div className="text-[12px] text-gov-subtle mt-1">
              ※ 행정정보 공동이용 동의로 자동 조회된 주소입니다.
            </div>
          </GovFormRow>
        </GovFormTable>

        {/* 2. 등본/초본 */}
        <h2 className="gov-section">2. 발급 문서 선택</h2>
        <GovFormTable testId="section-doctype">
          <GovFormRow label="문서 종류" required>
            <RadioGroup
              name="docType"
              value={docType}
              onChange={(v) => setDocType(v as DocType)}
              testId="opt-docType"
              options={[
                { value: '등본', label: '주민등록표 등본' },
                { value: '초본', label: '주민등록표 초본' },
              ]}
            />
          </GovFormRow>
          <GovFormRow label="발급형태" required>
            <RadioGroup
              name="형태"
              value={형태}
              onChange={(v) => set형태(v as 형태)}
              testId="opt-형태"
              options={[
                { value: '발급', label: '발급(전자문서)' },
                { value: '열람', label: '열람' },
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
        </GovFormTable>

        {/* 3. 포함 항목 — 등본/초본 분기 */}
        <h2 className="gov-section">3. 포함 항목 선택</h2>
        {docType === '등본' ? (
          <GovFormTable testId="section-options-deungbon">
            <GovFormRow label="세대주·세대원 표시">
              <CheckboxItem
                name="세대주세대원표시"
                label="세대주 및 세대원 전부 표시"
                checked={세대주세대원표시}
                onChange={set세대주세대원표시}
                testId="chk-세대주세대원표시"
              />
            </GovFormRow>
            <GovFormRow label="세대구성 사유 및 일자">
              <CheckboxItem
                name="세대구성사유일자"
                label="세대구성 사유 및 일자 포함"
                checked={세대구성사유일자}
                onChange={set세대구성사유일자}
                testId="chk-세대구성사유일자"
              />
            </GovFormRow>
            <GovFormRow label="세대원 주민등록번호">
              <CheckboxItem
                name="세대원주민번호뒷자리"
                label="세대원의 주민등록번호 뒷자리 표시 (기본: 미표시)"
                checked={세대원주민번호뒷자리}
                onChange={set세대원주민번호뒷자리}
                testId="chk-세대원주민번호뒷자리"
              />
            </GovFormRow>
            <GovFormRow label="전입일·변동일·변동사유">
              <CheckboxItem
                name="전입일변동"
                label="전입일·변동일·변동사유 포함"
                checked={전입일변동}
                onChange={set전입일변동}
                testId="chk-전입일변동"
              />
            </GovFormRow>
            <GovFormRow label="주소 변경 이력">
              <CheckboxItem
                name="주소변경이력"
                label="과거의 주소 변경 이력 포함"
                checked={주소변경이력}
                onChange={set주소변경이력}
                testId="chk-주소변경이력"
              />
            </GovFormRow>
            <GovFormRow label="동거인">
              <CheckboxItem
                name="동거인"
                label="동거인 표시"
                checked={동거인}
                onChange={set동거인}
                testId="chk-동거인"
              />
            </GovFormRow>
            <GovFormRow label="상세주소(동·호수)">
              <CheckboxItem
                name="상세주소"
                label="상세주소(동·호수) 포함"
                checked={상세주소}
                onChange={set상세주소}
                testId="chk-상세주소"
              />
            </GovFormRow>
          </GovFormTable>
        ) : (
          <GovFormTable testId="section-options-chobon">
            <GovFormRow label="과거 주소 변동사항">
              <RadioGroup
                name="과거주소변동"
                value={과거주소변동}
                onChange={(v) => set과거주소변동(v as PastRange)}
                testId="opt-과거주소변동"
                options={[
                  { value: 'none', label: '포함하지 않음' },
                  { value: 'recent', label: '최근 5년만 포함' },
                  { value: 'all', label: '전체 포함' },
                ]}
              />
            </GovFormRow>
            <GovFormRow label="세대주 및 관계">
              <CheckboxItem
                name="세대주관계"
                label="세대주 및 관계 표시"
                checked={세대주관계}
                onChange={set세대주관계}
                testId="chk-세대주관계"
              />
            </GovFormRow>
            <GovFormRow label="병역사항">
              <CheckboxItem
                name="병역사항"
                label="병역사항 포함"
                checked={병역사항}
                onChange={set병역사항}
                testId="chk-병역사항"
              />
            </GovFormRow>
            <GovFormRow label="주민등록번호 뒷자리">
              <CheckboxItem
                name="본인주민번호뒷자리"
                label="본인의 주민등록번호 뒷자리 표시 (기본: 미표시)"
                checked={본인주민번호뒷자리}
                onChange={set본인주민번호뒷자리}
                testId="chk-본인주민번호뒷자리"
              />
            </GovFormRow>
            <GovFormRow label="이름·주민번호 변경 내용">
              <CheckboxItem
                name="이름주민번호변경"
                label="이름 및 주민등록번호 변경 내용 포함"
                checked={이름주민번호변경}
                onChange={set이름주민번호변경}
                testId="chk-이름주민번호변경"
              />
            </GovFormRow>
          </GovFormTable>
        )}

        {/* 4. 발급 통수 / 사유 */}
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
              placeholder="예) 회사 제출용, 부동산 계약용"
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
          <a href="/minwon/resident-copy" className="gov-btn-secondary">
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
