import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion, getStore } from '@/lib/store'
import type { MoveInPayload } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!getStore().authed) {
    return NextResponse.json({ error: 'not authenticated' }, { status: 401 })
  }
  let payload: MoveInPayload
  try {
    payload = (await req.json()) as MoveInPayload
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }
  if (payload.세대구성 !== '세대주' && payload.세대구성 !== '편입') {
    return NextResponse.json({ error: 'invalid 세대구성' }, { status: 400 })
  }
  if (!payload.newAddress?.sido || !payload.newAddress?.detail) {
    return NextResponse.json({ error: 'incomplete new address' }, { status: 400 })
  }
  if (!Array.isArray(payload.transferringMembers) || payload.transferringMembers.length === 0) {
    return NextResponse.json(
      { error: 'must select at least one member' },
      { status: 400 },
    )
  }
  if (payload.세대구성 === '편입' && (!payload.편입세대주성명 || !payload.세대주관계)) {
    return NextResponse.json(
      { error: '편입 시 세대주 정보 필요' },
      { status: 400 },
    )
  }
  const c = appendCompletion({ type: 'move_in', payload })
  return NextResponse.json({ ok: true, completion: c })
}
