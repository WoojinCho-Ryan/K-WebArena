import { NextRequest, NextResponse } from 'next/server'
import { setAuthed } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  setAuthed(false)
  return NextResponse.redirect(new URL('/', req.url), { status: 303 })
}

export async function POST(req: NextRequest) {
  setAuthed(false)
  return NextResponse.redirect(new URL('/', req.url), { status: 303 })
}
