import { NextRequest, NextResponse } from 'next/server'
import { RESET_TOKEN, DEFAULT_PERSONA_ID } from '@/lib/constants'
import { resetStore } from '@/lib/store'
import { getPersona } from '@/lib/personas'

export const dynamic = 'force-dynamic'

// POST /api/_reset
// 헤더 또는 쿼리에 BENCHMARK_RESET_TOKEN 필요. body { persona?: string }
export async function POST(req: NextRequest) {
  const token =
    req.headers.get('x-benchmark-token') ?? req.nextUrl.searchParams.get('token')
  if (token !== RESET_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let personaId = DEFAULT_PERSONA_ID
  try {
    const body = await req.json().catch(() => ({}))
    if (body?.persona) personaId = String(body.persona)
  } catch {
    /* no body — fine */
  }

  if (!getPersona(personaId)) {
    return NextResponse.json(
      { error: `unknown persona: ${personaId}` },
      { status: 400 },
    )
  }

  const store = resetStore(personaId)
  return NextResponse.json({ ok: true, store })
}

// 디버그/편의: GET도 같은 토큰으로 허용
export async function GET(req: NextRequest) {
  return POST(req)
}
