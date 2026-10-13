import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { IncomeCertPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

const 연도 = ['2024', '2025'] as const
const 종류 = ['근로소득', '사업소득', '종합소득', '전체'] as const
const 용도 = ['대출', '비자', '관공서제출', '기타'] as const

export async function POST(req: NextRequest) {
  if (!getStore().authed) {
    return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  }
  let payload: IncomeCertPayload
  try {
    payload = (await req.json()) as IncomeCertPayload
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }
  if (!연도.includes(payload.과세연도 as any)) {
    return NextResponse.json({ error: 'invalid 과세연도' }, { status: 400 })
  }
  if (!종류.includes(payload.소득종류 as any)) {
    return NextResponse.json({ error: 'invalid 소득종류' }, { status: 400 })
  }
  if (!용도.includes(payload.사용용도 as any)) {
    return NextResponse.json({ error: 'invalid 사용용도' }, { status: 400 })
  }
  if (!Number.isInteger(payload.copies) || payload.copies < 1) {
    return NextResponse.json({ error: 'invalid copies' }, { status: 400 })
  }
  const c = appendCompletion({ type: 'income_cert', payload })
  return NextResponse.json({ ok: true, completion: c })
}
