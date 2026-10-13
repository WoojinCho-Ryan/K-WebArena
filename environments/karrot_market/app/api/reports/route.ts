import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { reason, reportedId, productId } = await req.json()
    if (!reason) return NextResponse.json({ success: false, error: '신고 사유를 입력해주세요.' }, { status: 400 })
    if (!reportedId && !productId) {
      return NextResponse.json({ success: false, error: '신고 대상을 지정해주세요.' }, { status: 400 })
    }

    const reporterId = (session.user as { id?: string }).id!
    const report = await db.report.create({ data: { reporterId, reportedId, productId, reason } })

    return NextResponse.json({ success: true, data: report }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
