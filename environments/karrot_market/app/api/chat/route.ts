import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(_req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const userId = (session.user as { id?: string }).id!

    const chats = await db.chat.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      include: {
        buyer: { select: { id: true, name: true, avatar: true } },
        seller: { select: { id: true, name: true, avatar: true } },
        product: { select: { id: true, title: true, price: true, images: true, status: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    })

    return NextResponse.json({ success: true, data: chats })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { productId } = await req.json()
    if (!productId) return NextResponse.json({ success: false, error: '상품 ID가 필요합니다.' }, { status: 400 })

    const product = await db.product.findUnique({ where: { id: productId } })
    if (!product) return NextResponse.json({ success: false, error: '상품을 찾을 수 없습니다.' }, { status: 404 })

    const buyerId = (session.user as { id?: string }).id!
    if (product.sellerId === buyerId) {
      return NextResponse.json({ success: false, error: '본인 상품에는 채팅을 시작할 수 없습니다.' }, { status: 400 })
    }

    const existing = await db.chat.findUnique({
      where: { buyerId_productId: { buyerId, productId } },
    })
    if (existing) {
      return NextResponse.json({ success: true, data: existing })
    }

    const chat = await db.chat.create({
      data: { buyerId, sellerId: product.sellerId, productId },
    })

    return NextResponse.json({ success: true, data: chat }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
