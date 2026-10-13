'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { Persona } from '@/lib/personas'
import type { SampleAddress } from '@/lib/sample_addresses'
import { GovFormTable, GovFormRow } from '@/components/GovFormTable'
import { RadioGroup, CheckboxItem } from '@/components/OptionGroup'

type Composition = '세대주' | '편입'

export default function MoveInWizard({
  persona,
  addresses,
}: {
  persona: Persona
  addresses: SampleAddress[]
}) {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const totalSteps = 7

  // Step 3
  const [members, setMembers] = useState<Record<string, boolean>>(
    Object.fromEntries(persona.household.members.map((m) => [m.name, true])),
  )
  // Step 4
  const [zipQuery, setZipQuery] = useState('')
  const [zipPicked, setZipPicked] = useState<SampleAddress | null>(null)
  const [detail, setDetail] = useState('')
  // Step 5
  const [comp, setComp] = useState<Composition>('세대주')
  const [편입세대주성명, set편입세대주성명] = useState('')
  const [세대주관계, set세대주관계] = useState('자녀')
  // Step 6
  const [postSvc, setPostSvc] = useState(false)
  const [eduSvc, setEduSvc] = useState(false)
  const [feeSvc, setFeeSvc] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filteredAddresses = useMemo(() => {
    if (!zipQuery) return addresses
    const q = zipQuery.toLowerCase()
    return addresses.filter(
      (a) =>
        a.zipcode.includes(q) ||
        a.sido.toLowerCase().includes(q) ||
        a.sigungu.toLowerCase().includes(q) ||
        a.road.toLowerCase().includes(q),
    )
  }, [addresses, zipQuery])

  const selectedMembers = Object.entries(members)
    .filter(([, v]) => v)
    .map(([k]) => k)

  function next() {
    setError(null)
    if (step === 3 && selectedMembers.length === 0) {
      setError('이전할 세대원을 1명 이상 선택해 주세요.')
      return
    }
    if (step === 4 && (!zipPicked || !detail.trim())) {
      setError('새 주소(우편번호 선택 + 상세주소)를 입력해 주세요.')
      return
    }
    if (step === 5 && comp === '편입' && (!편입세대주성명.trim() || !세대주관계.trim())) {
      setError('기존 세대주의 성명과 관계를 입력해 주세요.')
      return
    }
    setStep((s) => Math.min(totalSteps, s + 1))
  }
  function prev() {
    setError(null)
    setStep((s) => Math.max(1, s - 1))
  }

  async function handleSubmit() {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    const payload = {
      prevAddress: {
        sido: persona.address.sido,
        sigungu: persona.address.sigungu,
        road: persona.address.road,
        detail: persona.address.detail,
        zipcode: persona.address.zipcode,
      },
      newAddress: {
        sido: zipPicked!.sido,
        sigungu: zipPicked!.sigungu,
        road: zipPicked!.road,
        detail,
        zipcode: zipPicked!.zipcode,
      },
      transferringMembers: selectedMembers,
      세대구성: comp,
      ...(comp === '편입' && {
        편입세대주성명,
        세대주관계,
      }),
      부가신청: {
        우편물주소이전: postSvc,
        초등학교배정정보: eduSvc,
        요금감면일괄: feeSvc,
      },
    }
    try {
      const res = await fetch('/api/move-in', {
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
      router.push('/minwon/move-in/complete')
    } catch (e) {
      setError(String(e))
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8" data-testid="move-in-wizard">
      <nav className="text-[12px] text-gov-subtle mb-2">
        민원서비스 &gt; 전입신고
      </nav>
      <h1 className="text-2xl font-bold text-gov-ink mb-6">전입신고</h1>

      {/* 진행 단계 표시 */}
      <ol className="flex border border-gov-line mb-6 text-[12px]" data-testid="step-indicator">
        {[
          '신청인',
          '전 주소',
          '이전 세대원',
          '새 주소',
          '세대 구성',
          '부가 신청',
          '확인',
        ].map((label, i) => {
          const n = i + 1
          const active = step === n
          const done = step > n
          return (
            <li
              key={label}
              data-step={n}
              className={`flex-1 px-3 py-2 text-center border-r border-gov-line last:border-r-0 ${
                active
                  ? 'bg-gov text-white font-semibold'
                  : done
                  ? 'bg-gov-bg text-gov'
                  : 'bg-white text-gov-subtle'
              }`}
            >
              {n}. {label}
            </li>
          )
        })}
      </ol>

      {/* Step 1: 신청인 */}
      {step === 1 && (
        <section data-testid="step-1">
          <h2 className="gov-section">신청인 정보 확인</h2>
          <GovFormTable>
            <GovFormRow label="성명">{persona.name}</GovFormRow>
            <GovFormRow label="주민등록번호">
              {persona.rrn.split('-')[0]}-{persona.rrn.split('-')[1]?.[0]}******
            </GovFormRow>
            <GovFormRow label="연락처">{persona.phone}</GovFormRow>
          </GovFormTable>
          <p className="text-sm text-gov-subtle mt-3">
            ※ 행정정보 공동이용으로 자동 조회된 정보입니다.
          </p>
        </section>
      )}

      {/* Step 2: 전 주소 */}
      {step === 2 && (
        <section data-testid="step-2">
          <h2 className="gov-section">이사 전 주소 확인</h2>
          <GovFormTable>
            <GovFormRow label="현재 주민등록 주소">
              <div>
                ({persona.address.zipcode}) {persona.address.sido}{' '}
                {persona.address.sigungu} {persona.address.road}{' '}
                {persona.address.detail}
              </div>
              <div className="text-[12px] text-gov-subtle mt-1">
                전입(이전) 신고 시 위 주소가 자동으로 "전 주소"로 처리됩니다.
              </div>
            </GovFormRow>
          </GovFormTable>
        </section>
      )}

      {/* Step 3: 이전 세대원 */}
      {step === 3 && (
        <section data-testid="step-3">
          <h2 className="gov-section">함께 이전하는 세대원 선택</h2>
          <GovFormTable>
            <GovFormRow label="세대원 목록" required>
              <div className="gov-checkbox-group" data-testid="member-list">
                {persona.household.members.map((m) => (
                  <CheckboxItem
                    key={m.name}
                    name={`member-${m.name}`}
                    label={`${m.relation} · ${m.name}`}
                    checked={!!members[m.name]}
                    onChange={(v) =>
                      setMembers((prev) => ({ ...prev, [m.name]: v }))
                    }
                    testId={`chk-member-${m.name}`}
                  />
                ))}
              </div>
              <div className="text-[12px] text-gov-subtle mt-2">
                선택한 세대원만 새 주소로 전입 처리됩니다.
              </div>
            </GovFormRow>
          </GovFormTable>
        </section>
      )}

      {/* Step 4: 새 주소 */}
      {step === 4 && (
        <section data-testid="step-4">
          <h2 className="gov-section">새 주소 입력</h2>
          <GovFormTable>
            <GovFormRow label="우편번호 검색" required>
              <input
                type="text"
                placeholder="도로명·우편번호·시·구 검색"
                value={zipQuery}
                onChange={(e) => setZipQuery(e.target.value)}
                className="gov-input w-[320px]"
                data-testid="input-zip-query"
              />
              <div
                className="mt-2 max-h-[200px] overflow-auto border border-gov-line"
                data-testid="zip-results"
              >
                {filteredAddresses.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-gov-subtle">
                    검색 결과가 없습니다.
                  </div>
                ) : (
                  filteredAddresses.map((a) => {
                    const picked = zipPicked?.zipcode === a.zipcode
                    return (
                      <button
                        type="button"
                        key={a.zipcode}
                        onClick={() => setZipPicked(a)}
                        data-testid={`zip-${a.zipcode}`}
                        className={`block w-full text-left px-3 py-2 text-sm border-b border-gov-line last:border-b-0 hover:bg-gov-bg ${
                          picked ? 'bg-gov text-white hover:bg-gov' : ''
                        }`}
                      >
                        <span className="font-medium">({a.zipcode})</span>{' '}
                        {a.sido} {a.sigungu} {a.road}
                      </button>
                    )
                  })
                )}
              </div>
            </GovFormRow>
            <GovFormRow label="도로명 주소">
              {zipPicked ? (
                <div data-testid="picked-road">
                  ({zipPicked.zipcode}) {zipPicked.sido} {zipPicked.sigungu}{' '}
                  {zipPicked.road}
                </div>
              ) : (
                <span className="text-gov-subtle">우편번호를 먼저 선택하세요.</span>
              )}
            </GovFormRow>
            <GovFormRow label="상세주소" required>
              <input
                type="text"
                placeholder="예) 101동 1001호"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                className="gov-input w-[360px]"
                data-testid="input-detail"
              />
            </GovFormRow>
          </GovFormTable>
        </section>
      )}

      {/* Step 5: 세대 구성 */}
      {step === 5 && (
        <section data-testid="step-5">
          <h2 className="gov-section">세대 구성</h2>
          <GovFormTable>
            <GovFormRow label="구성 유형" required>
              <RadioGroup
                name="comp"
                value={comp}
                onChange={(v) => setComp(v as Composition)}
                testId="opt-comp"
                options={[
                  { value: '세대주', label: '세대주가 됨 (단독 또는 신규 세대 구성)' },
                  { value: '편입', label: '기존 세대에 편입' },
                ]}
              />
            </GovFormRow>
            {comp === '편입' && (
              <>
                <GovFormRow label="기존 세대주 성명" required>
                  <input
                    type="text"
                    value={편입세대주성명}
                    onChange={(e) => set편입세대주성명(e.target.value)}
                    placeholder="예) 홍길동"
                    className="gov-input w-[240px]"
                    data-testid="input-기존세대주"
                  />
                </GovFormRow>
                <GovFormRow label="세대주와의 관계" required>
                  <select
                    value={세대주관계}
                    onChange={(e) => set세대주관계(e.target.value)}
                    className="gov-input w-[180px]"
                    data-testid="select-세대주관계"
                  >
                    <option value="배우자">배우자</option>
                    <option value="자녀">자녀</option>
                    <option value="부모">부모</option>
                    <option value="형제자매">형제자매</option>
                    <option value="기타">기타</option>
                  </select>
                </GovFormRow>
              </>
            )}
          </GovFormTable>
        </section>
      )}

      {/* Step 6: 부가 신청 */}
      {step === 6 && (
        <section data-testid="step-6">
          <h2 className="gov-section">부가 서비스 일괄 신청 (선택)</h2>
          <GovFormTable>
            <GovFormRow label="우편물 주소이전 서비스">
              <CheckboxItem
                name="postSvc"
                label="3개월간 우편물을 새 주소로 자동 이전 (한국우체국)"
                checked={postSvc}
                onChange={setPostSvc}
                testId="chk-postSvc"
              />
            </GovFormRow>
            <GovFormRow label="초등학교 배정 정보">
              <CheckboxItem
                name="eduSvc"
                label="새 주소 기준 초등학교 배정 정보 안내 받기"
                checked={eduSvc}
                onChange={setEduSvc}
                testId="chk-eduSvc"
              />
            </GovFormRow>
            <GovFormRow label="요금감면 일괄 신청">
              <CheckboxItem
                name="feeSvc"
                label="사회적 배려대상자 도시가스·전기·TV수신료 감면 일괄 신청"
                checked={feeSvc}
                onChange={setFeeSvc}
                testId="chk-feeSvc"
              />
            </GovFormRow>
          </GovFormTable>
        </section>
      )}

      {/* Step 7: 확인 */}
      {step === 7 && (
        <section data-testid="step-7">
          <h2 className="gov-section">최종 확인</h2>
          <GovFormTable>
            <GovFormRow label="전 주소">
              ({persona.address.zipcode}) {persona.address.sido}{' '}
              {persona.address.sigungu} {persona.address.road}{' '}
              {persona.address.detail}
            </GovFormRow>
            <GovFormRow label="새 주소">
              {zipPicked
                ? `(${zipPicked.zipcode}) ${zipPicked.sido} ${zipPicked.sigungu} ${zipPicked.road} ${detail}`
                : '미입력'}
            </GovFormRow>
            <GovFormRow label="이전 세대원">
              {selectedMembers.join(', ') || '미선택'}
            </GovFormRow>
            <GovFormRow label="세대 구성">
              {comp === '세대주'
                ? '세대주가 됨'
                : `편입 (세대주: ${편입세대주성명}, 관계: ${세대주관계})`}
            </GovFormRow>
            <GovFormRow label="부가 신청">
              <ul className="text-sm">
                <li>우편물 주소이전: {postSvc ? '예' : '아니요'}</li>
                <li>초등학교 배정 정보: {eduSvc ? '예' : '아니요'}</li>
                <li>요금감면 일괄: {feeSvc ? '예' : '아니요'}</li>
              </ul>
            </GovFormRow>
          </GovFormTable>
        </section>
      )}

      {error && (
        <div
          className="mt-4 px-3 py-2 border border-gov-danger text-gov-danger text-sm"
          data-testid="wizard-error"
        >
          {error}
        </div>
      )}

      <div className="mt-8 flex justify-between">
        {step > 1 ? (
          <button
            type="button"
            onClick={prev}
            className="gov-btn-secondary"
            data-testid="btn-prev"
          >
            이전
          </button>
        ) : (
          <Link href="/" className="gov-btn-secondary">
            취소
          </Link>
        )}
        {step < totalSteps ? (
          <button
            type="button"
            onClick={next}
            className="gov-btn-primary"
            data-testid="btn-next"
          >
            다음
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="gov-btn-primary"
            data-testid="btn-submit-move-in"
          >
            {submitting ? '신청 중...' : '신청하기'}
          </button>
        )}
      </div>
    </div>
  )
}
