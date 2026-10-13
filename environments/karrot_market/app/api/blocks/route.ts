import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { blockedId } = await req.json()
    if (!blockedId) return NextResponse.json({ success: false, error: '차단할 사용자 ID가 필요합니다.' }, { status: 400 })

    const blockerId = (session.user as { id?: string }).id!
    if (blockerId === blockedId) {
      return NextResponse.json({ success: false, error: '자신을 차단할 수 없습니다.' }, { status: 400 })
    }

    const existing = await db.block.findUnique({ where: { blockerId_blockedId: { blockerId, blockedId } } })
    if (existing) {
      await db.block.delete({ where: { blockerId_blockedId: { blockerId, blockedId } } })
      return NextResponse.json({ success: true, data: { blocked: false } })
    }

    const block = await db.block.create({ data: { blockerId, blockedId } })
    return NextResponse.json({ success: true, data: { blocked: true, block } }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
