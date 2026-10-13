import { NextRequest, NextResponse } from 'next/server'
import { appendCompletion } from '@/lib/store'
import { lookupDocument } from '@/lib/verify'

export const dynamic = 'force-dynamic'

// POST /api/verify  form: docNumber=...
export async function POST(req: NextRequest) {
  const form = await req.formData()
  const docNumber = String(form.get('docNumber') ?? '').trim().toUpperCase()
  if (!docNumber) {
    return NextResponse.redirect(new URL('/verify?error=empty', req.url), {
      status: 303,
    })
  }
  const found = lookupDocument(docNumber)
  const result: '정상' | '위변조의심' | '확인불가' = found?.result ?? '확인불가'
  appendCompletion({
    type: 'verify_check',
    payload: { docNumber, result },
  })
  const url = new URL(`/verify?docNumber=${encodeURIComponent(docNumber)}`, req.url)
  return NextResponse.redirect(url, { status: 303 })
}
