import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const userId = (session.user as { id?: string }).id!
    const chat = await db.chat.findUnique({
      where: { id: params.id },
      include: {
        buyer: { select: { id: true, name: true, avatar: true } },
        seller: { select: { id: true, name: true, avatar: true } },
        product: {
          select: {
            id: true, title: true, price: true, images: true, status: true, negotiable: true,
          },
        },
      },
    })

    if (!chat) return NextResponse.json({ success: false, error: '채팅방을 찾을 수 없습니다.' }, { status: 404 })
    if (chat.buyerId !== userId && chat.sellerId !== userId) {
      return NextResponse.json({ success: false, error: '접근 권한이 없습니다.' }, { status: 403 })
    }

    return NextResponse.json({ success: true, data: chat })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
