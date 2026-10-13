import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { DrivingRecordCertPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  let p: DrivingRecordCertPayload
  try { p = (await req.json()) as DrivingRecordCertPayload } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }) }
  if (!['국문', '영문'].includes(p.언어 as string)) return NextResponse.json({ error: 'invalid 언어' }, { status: 400 })
  if (!Number.isInteger(p.copies) || p.copies < 1) return NextResponse.json({ error: 'invalid copies' }, { status: 400 })
  const c = appendCompletion({ type: 'driving_record_cert', payload: p })
  return NextResponse.json({ ok: true, completion: c })
}
