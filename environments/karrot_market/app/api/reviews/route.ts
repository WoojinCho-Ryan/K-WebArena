import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { revieweeId, score, text } = await req.json()
    if (!revieweeId || score == null || !text) {
      return NextResponse.json({ success: false, error: '필수 항목을 입력해주세요.' }, { status: 400 })
    }
    if (score < 1 || score > 5) {
      return NextResponse.json({ success: false, error: '점수는 1~5 사이여야 합니다.' }, { status: 400 })
    }

    const reviewerId = (session.user as { id?: string }).id!
    if (reviewerId === revieweeId) {
      return NextResponse.json({ success: false, error: '자신에게 후기를 작성할 수 없습니다.' }, { status: 400 })
    }

    const review = await db.review.create({ data: { reviewerId, revieweeId, score, text } })

    const delta = score >= 4 ? 0.1 : score <= 2 ? -0.1 : 0
    if (delta !== 0) {
      await db.user.update({
        where: { id: revieweeId },
        data: { temperature: { increment: delta } },
      })
    }

    return NextResponse.json({ success: true, data: review }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
