import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { MarriageRegisterPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  let p: MarriageRegisterPayload
  try { p = (await req.json()) as MarriageRegisterPayload } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }) }
  for (const key of ['본인성명', '배우자성명', '배우자주민번호', '증인1성명', '증인2성명', '등록기준지'] as const) {
    if (!String((p as any)[key] ?? '').trim()) {
      return NextResponse.json({ error: `${key} 필요` }, { status: 400 })
    }
  }
  if (!/^\d{6}-\d{7}$/.test(p.배우자주민번호)) {
    return NextResponse.json({ error: '배우자 주민번호 형식 오류' }, { status: 400 })
  }
  const c = appendCompletion({ type: 'marriage_register', payload: p })
  return NextResponse.json({ ok: true, completion: c })
}
