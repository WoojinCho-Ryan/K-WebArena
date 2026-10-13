import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

// GET /api/town/[id] - 게시글 상세
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const post = await db.townPost.findUnique({
      where: { id: params.id },
      include: {
        author: { select: { id: true, name: true, avatar: true, region: true } },
        _count: { select: { comments: true } },
      },
    })
    if (!post) return NextResponse.json({ success: false, error: '게시글을 찾을 수 없습니다.' }, { status: 404 })
    return NextResponse.json({ success: true, data: post })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

// POST /api/town/[id] - 하트(좋아요) 토글
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { action } = await req.json()  // action: 'like' | 'unlike'

    const post = await db.townPost.findUnique({ where: { id: params.id } })
    if (!post) return NextResponse.json({ success: false, error: '게시글을 찾을 수 없습니다.' }, { status: 404 })

    const updated = await db.townPost.update({
      where: { id: params.id },
      data: { likes: { increment: action === 'unlike' ? -1 : 1 } },
      select: { likes: true },
    })

    return NextResponse.json({ success: true, likes: Math.max(0, updated.likes) })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
