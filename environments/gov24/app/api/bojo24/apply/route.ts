import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getActivePersona, getStore } from '@/lib/store'
import { getService, matchesService } from '@/lib/matcher'

export const dynamic = 'force-dynamic'

// POST /api/bojo24/apply  form: svcId=...&reason=...
// 인증 + 정보연계 동의 + 자격 일치 필요.
export async function POST(req: NextRequest) {
  const store = getStore()
  if (!store.authed) {
    return NextResponse.redirect(new URL('/auth?returnTo=/bojo24', req.url), {
      status: 303,
    })
  }
  if (!store.bojoConsented) {
    return NextResponse.redirect(new URL('/bojo24', req.url), { status: 303 })
  }
  const form = await req.formData()
  const svcId = String(form.get('svcId') ?? '')
  const reason = String(form.get('reason') ?? '')
  const svc = getService(svcId)
  if (!svc) {
    return NextResponse.json({ error: 'unknown service' }, { status: 400 })
  }
  const persona = getActivePersona()
  if (!matchesService(persona, svc)) {
    return NextResponse.redirect(
      new URL(`/bojo24/svc/${svcId}?error=ineligible`, req.url),
      { status: 303 },
    )
  }
  appendCompletion({
    type: 'bojo_apply',
    payload: { svcId, persona: persona.id, reason: reason || undefined } as any,
  })
  return NextResponse.redirect(
    new URL(`/bojo24/complete?svcId=${svcId}`, req.url),
    { status: 303 },
  )
}
