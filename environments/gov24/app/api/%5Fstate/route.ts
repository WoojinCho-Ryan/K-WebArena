import { NextResponse } from 'next/server'
import { getStore } from '@/lib/store'

export const dynamic = 'force-dynamic'

// GET /api/_state — 채점기가 호출. 인증 없음 (관찰 전용).
export async function GET() {
  return NextResponse.json(getStore())
}
