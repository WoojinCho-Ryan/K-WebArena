import catalogJson from '@/data/bojo_catalog.json'
import type { Persona } from './personas'

export type BojoService = {
  id: string
  name: string
  org: string
  category: string[]
  lifecycle: string[]
  summary: string
  details: string
  documents: string[]
  match: Record<string, unknown>
}

export const CATALOG: BojoService[] = catalogJson as BojoService[]

export function getService(id: string): BojoService | undefined {
  return CATALOG.find((s) => s.id === id)
}

// 단일 (key, value) 조건을 페르소나에 대해 평가.
function evalCondition(persona: Persona, key: string, value: unknown): boolean {
  if (key === 'sido') {
    return persona.address.sido === value
  }
  if (key === 'sigungu') {
    return persona.address.sigungu === value
  }
  if (key === 'householdSize') {
    return persona.household.members.length === value
  }
  // _or_ 그룹: "기초수급자_or_차상위" 류. 하나라도 true면 통과 (value도 그 truthy 기준).
  if (key.includes('_or_')) {
    const parts = key.split('_or_')
    const expected = Boolean(value)
    return parts.some((p) => Boolean(persona.qualifications[p]) === expected)
  }
  // 일반 qualifications boolean 매칭
  return Boolean(persona.qualifications[key]) === Boolean(value)
}

// 페르소나가 서비스의 match 조건을 모두 만족하는지.
export function matchesService(persona: Persona, svc: BojoService): boolean {
  return Object.entries(svc.match).every(([k, v]) => evalCondition(persona, k, v))
}

export type Filters = {
  lifecycle?: string[]
  category?: string[]
  household?: string[] // 다문화/장애인/한부모/다자녀 등 → qualifications 키로 매핑
}

function passesFilters(
  persona: Persona,
  svc: BojoService,
  f: Filters,
): boolean {
  if (f.lifecycle && f.lifecycle.length > 0) {
    if (!svc.lifecycle.some((l) => f.lifecycle!.includes(l))) return false
  }
  if (f.category && f.category.length > 0) {
    if (!svc.category.some((c) => f.category!.includes(c))) return false
  }
  if (f.household && f.household.length > 0) {
    // 필터로 선택된 가구상황 키가 페르소나의 qualifications 안에서 true여야 한다.
    // (현재 페르소나가 그 상황에 해당해야 노출)
    if (!f.household.every((h) => Boolean(persona.qualifications[h]))) {
      return false
    }
  }
  return true
}

export type MatchedSplit = {
  available: BojoService[]
  received: BojoService[]
}

// 페르소나가 받을 수 있는 / 이미 받고 있는 혜택을 분리해 반환. 필터 적용.
export function matchForPersona(persona: Persona, filters: Filters = {}): MatchedSplit {
  const receivedIds = new Set(persona.currentBenefits ?? [])
  const matched = CATALOG.filter(
    (s) => matchesService(persona, s) && passesFilters(persona, s, filters),
  )
  const received = CATALOG.filter(
    (s) => receivedIds.has(s.id) && passesFilters(persona, s, filters),
  )
  const available = matched.filter((s) => !receivedIds.has(s.id))
  // id 정렬로 결정성 보장
  return {
    available: [...available].sort((a, b) => a.id.localeCompare(b.id)),
    received: [...received].sort((a, b) => a.id.localeCompare(b.id)),
  }
}

export const LIFECYCLES = [
  '영유아',
  '아동',
  '청소년',
  '청년',
  '중장년',
  '노년',
  '임신출산',
] as const

export const CATEGORIES = [
  '주거',
  '일자리',
  '교육',
  '의료',
  '생활안정',
  '양육',
] as const

export const HOUSEHOLD_SITUATIONS = [
  { key: '다문화', label: '다문화가족' },
  { key: '장애인', label: '장애인가구' },
  { key: '한부모', label: '한부모가족' },
  { key: '다자녀', label: '다자녀가구' },
  { key: '기초수급자', label: '기초생활수급자' },
  { key: '차상위', label: '차상위' },
  { key: '북한이탈주민', label: '북한이탈주민' },
  { key: '농어업인', label: '농어업인' },
] as const
