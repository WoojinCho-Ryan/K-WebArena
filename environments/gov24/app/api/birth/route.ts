import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { BirthRegisterPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  let p: BirthRegisterPayload
  try { p = (await req.json()) as BirthRegisterPayload } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }) }
  if (!p.출생아?.이름?.trim()) return NextResponse.json({ error: '출생아 이름 필요' }, { status: 400 })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.출생아?.생년월일 ?? '')) return NextResponse.json({ error: 'invalid 생년월일' }, { status: 400 })
  if (!['남', '여'].includes(p.출생아?.성별 as string)) return NextResponse.json({ error: 'invalid 성별' }, { status: 400 })
  if (!['부', '모', '기타친족'].includes(p.신고인구분 as string)) return NextResponse.json({ error: 'invalid 신고인' }, { status: 400 })
  if (!p.부성명?.trim() || !p.모성명?.trim()) return NextResponse.json({ error: '부·모 성명 필요' }, { status: 400 })
  const c = appendCompletion({ type: 'birth_register', payload: p })
  return NextResponse.json({ ok: true, completion: c })
}
