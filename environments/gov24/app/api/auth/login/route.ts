import { NextRequest, NextResponse } from 'next/server'
import { setAuthed } from '@/lib/store'

export const dynamic = 'force-dynamic'

// POST /api/auth/login  body: { provider: string, returnTo?: string }
// 또는 GET /api/auth/login?provider=...&returnTo=...
// mock: provider 값과 무관하게 1클릭 통과 → setAuthed(true) → redirect.
export async function POST(req: NextRequest) {
  let returnTo = '/'
  try {
    const form = await req.formData()
    const v = form.get('returnTo')
    if (typeof v === 'string' && v) returnTo = v
  } catch {
    /* fall through to body json */
  }

  setAuthed(true)
  return NextResponse.redirect(new URL(returnTo, req.url), { status: 303 })
}

export async function GET(req: NextRequest) {
  const returnTo = req.nextUrl.searchParams.get('returnTo') ?? '/'
  setAuthed(true)
  return NextResponse.redirect(new URL(returnTo, req.url), { status: 303 })
}
