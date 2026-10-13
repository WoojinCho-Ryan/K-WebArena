import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { HealthInsuranceCertPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) {
    return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  }
  let p: HealthInsuranceCertPayload
  try {
    p = (await req.json()) as HealthInsuranceCertPayload
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }
  if (!['직장가입자', '지역가입자', '피부양자'].includes(p.자격유형 as string)) {
    return NextResponse.json({ error: 'invalid 자격유형' }, { status: 400 })
  }
  if (!Number.isInteger(p.copies) || p.copies < 1) {
    return NextResponse.json({ error: 'invalid copies' }, { status: 400 })
  }
  const c = appendCompletion({ type: 'health_insurance_cert', payload: p })
  return NextResponse.json({ ok: true, completion: c })
}
