import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { LocalTaxCertPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  let p: LocalTaxCertPayload
  try { p = (await req.json()) as LocalTaxCertPayload } catch { return NextResponse.json({ error: 'invalid body' }, { status: 400 }) }
  if (!['입찰', '대출', '비자', '기타'].includes(p.사용용도 as string))
    return NextResponse.json({ error: 'invalid 사용용도' }, { status: 400 })
  if (p.유효기간연장 && !p.연장사유)
    return NextResponse.json({ error: '연장 시 사유 필요' }, { status: 400 })
  if (!Number.isInteger(p.copies) || p.copies < 1) return NextResponse.json({ error: 'invalid copies' }, { status: 400 })
  const c = appendCompletion({ type: 'local_tax_cert', payload: p })
  return NextResponse.json({ ok: true, completion: c })
}
