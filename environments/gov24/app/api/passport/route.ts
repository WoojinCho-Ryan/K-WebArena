import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { PassportAppPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  let p: PassportAppPayload
  try { p = (await req.json()) as PassportAppPayload } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }) }
  if (!['일반', '관용', '외교관'].includes(p.종류 as string)) return NextResponse.json({ error: 'invalid 종류' }, { status: 400 })
  if (!['신규', '재발급', '분실재발급'].includes(p.발급구분 as string)) return NextResponse.json({ error: 'invalid 발급구분' }, { status: 400 })
  if (!['58면', '26면'].includes(p.면수 as string)) return NextResponse.json({ error: 'invalid 면수' }, { status: 400 })
  if (!['10년', '5년', '단수'].includes(p.유효기간 as string)) return NextResponse.json({ error: 'invalid 유효기간' }, { status: 400 })
  if (!p.영문이름?.trim()) return NextResponse.json({ error: '영문이름 필요' }, { status: 400 })
  if (!p.수령기관?.trim()) return NextResponse.json({ error: '수령기관 필요' }, { status: 400 })
  const c = appendCompletion({ type: 'passport_app', payload: p })
  return NextResponse.json({ ok: true, completion: c })
}
