import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { ResidentCopyPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

// POST /api/resident-copy  body: ResidentCopyPayload
// 인증된 사용자만 가능. 성공 시 completions에 append하고 payload를 응답.
export async function POST(req: NextRequest) {
  const store = getStore()
  if (!store.authed) {
    return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  }

  let payload: ResidentCopyPayload
  try {
    payload = (await req.json()) as ResidentCopyPayload
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }

  if (payload.docType !== '등본' && payload.docType !== '초본') {
    return NextResponse.json({ error: 'invalid docType' }, { status: 400 })
  }
  if (!Number.isInteger(payload.copies) || payload.copies < 1) {
    return NextResponse.json({ error: 'invalid copies' }, { status: 400 })
  }

  const c = appendCompletion({ type: 'resident_copy', payload })
  return NextResponse.json({ ok: true, completion: c })
}
