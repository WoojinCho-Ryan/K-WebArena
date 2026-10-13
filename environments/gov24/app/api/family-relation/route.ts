import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { FamilyRelationCertPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) {
    return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  }
  let payload: FamilyRelationCertPayload
  try {
    payload = (await req.json()) as FamilyRelationCertPayload
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }
  if (!['일반', '상세', '특정'].includes(payload.형태 as string)) {
    return NextResponse.json({ error: 'invalid 형태' }, { status: 400 })
  }
  if (!Number.isInteger(payload.copies) || payload.copies < 1) {
    return NextResponse.json({ error: 'invalid copies' }, { status: 400 })
  }
  if (payload.형태 === '특정' && !payload.특정대상) {
    return NextResponse.json({ error: '특정 형태는 대상이 필요합니다' }, { status: 400 })
  }
  const c = appendCompletion({ type: 'family_relation_cert', payload })
  return NextResponse.json({ ok: true, completion: c })
}
