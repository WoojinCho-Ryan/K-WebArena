import seed from '@/data/verify_seed.json'
import { findCompletionByConfirmation, COMPLETION_LABELS } from './store'

export type VerifyEntry = {
  result: '정상' | '위변조의심'
  type: string
  issuedAt: string
  issuedBy: string
  note?: string
}

const SEED = seed as Record<string, VerifyEntry>

export function lookupDocument(docNumber: string): VerifyEntry | null {
  const normalized = docNumber.trim().toUpperCase()
  if (SEED[normalized]) return SEED[normalized]

  // 본 사이트에서 실제 발급·접수된 문서도 진위확인 대상.
  const completion = findCompletionByConfirmation(normalized)
  if (completion) {
    return {
      result: '정상',
      type: COMPLETION_LABELS[completion.type] ?? completion.type,
      issuedAt: completion.ts.slice(0, 10),
      issuedBy: '정부24',
    }
  }
  return null
}
