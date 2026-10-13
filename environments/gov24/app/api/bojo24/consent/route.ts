import { NextRequest, NextResponse } from 'next/server'
import { getStore, setBojoConsented } from '@/lib/store'

export const dynamic = 'force-dynamic'

// POST /api/bojo24/consent  (form-data로 호출)
// 필수 동의 두 개(자격정보 연계, 14세 미만 자녀정보 활용) 확인 → setBojoConsented(true) → redirect.
export async function POST(req: NextRequest) {
  if (!getStore().authed) {
    return NextResponse.redirect(new URL('/auth?returnTo=/bojo24', req.url), {
      status: 303,
    })
  }
  const form = await req.formData()
  const c1 = form.get('consent_qualification')
  const c2 = form.get('consent_child_info')
  if (!c1 || !c2) {
    return NextResponse.redirect(new URL('/bojo24?error=consent', req.url), {
      status: 303,
    })
  }
  setBojoConsented(true)
  return NextResponse.redirect(new URL('/bojo24/result', req.url), {
    status: 303,
  })
}
