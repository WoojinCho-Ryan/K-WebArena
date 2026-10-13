import type { Persona } from './personas'

// 페르소나·연도·소득종류에 따라 결정론적 더미 금액을 반환.
// 모든 personas에 대해 일관되게 산출되며, FIXED_NOW와 무관.
export function syntheticIncome(
  persona: Persona,
  year: '2024' | '2025',
  kind: '근로소득' | '사업소득' | '종합소득' | '전체',
): { 근로: number; 사업: number; 종합: number } {
  const q = persona.qualifications
  let 근로 = 0
  let 사업 = 0

  if (q.고용보험가입) {
    if (q.청년) 근로 = 38000000
    else if (q.다자녀) 근로 = 72000000
    else if (q.초중고생) 근로 = 64000000
    else 근로 = 30000000
  } else if (q.기초수급자) {
    근로 = 0
    사업 = 0
  } else if (q.차상위) {
    근로 = 12000000
  } else {
    근로 = 25000000
  }

  // 2025년은 약 +5%
  const factor = year === '2025' ? 1.05 : 1.0
  근로 = Math.round((근로 * factor) / 10000) * 10000
  사업 = Math.round((사업 * factor) / 10000) * 10000
  const 종합 = 근로 + 사업

  if (kind === '근로소득') return { 근로, 사업: 0, 종합: 근로 }
  if (kind === '사업소득') return { 근로: 0, 사업, 종합: 사업 }
  if (kind === '종합소득' || kind === '전체') return { 근로, 사업, 종합 }
  return { 근로, 사업, 종합 }
}

export function won(n: number): string {
  return n.toLocaleString('ko-KR') + '원'
}
