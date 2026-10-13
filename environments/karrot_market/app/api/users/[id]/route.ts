import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await db.user.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        avatar: true,
        region: true,
        temperature: true,
        createdAt: true,
        _count: { select: { products: true, writtenReviews: true } },
        receivedReviews: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { reviewer: { select: { id: true, name: true, avatar: true } } },
        },
        products: {
          orderBy: { createdAt: 'desc' },
          take: 12,
          select: {
            id: true, title: true, price: true, images: true,
            status: true, region: true, createdAt: true,
            _count: { select: { likes: true } },
          },
        },
      },
    })

    if (!user) return NextResponse.json({ success: false, error: '사용자를 찾을 수 없습니다.' }, { status: 404 })
    return NextResponse.json({ success: true, data: user })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const userId = (session.user as { id?: string }).id!
    if (userId !== params.id) {
      return NextResponse.json({ success: false, error: '수정 권한이 없습니다.' }, { status: 403 })
    }

    const { name, avatar, region } = await req.json()
    const updated = await db.user.update({
      where: { id: params.id },
      data: {
        name: name || undefined,
        avatar: avatar || undefined,
        region: region || undefined,
      },
      select: { id: true, name: true, avatar: true, region: true, temperature: true },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
