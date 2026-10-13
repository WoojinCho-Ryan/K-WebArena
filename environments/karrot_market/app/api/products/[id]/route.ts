import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await db.product.findUnique({
      where: { id: params.id },
      include: {
        seller: { select: { id: true, name: true, avatar: true, region: true, temperature: true } },
        _count: { select: { likes: true, chats: true } },
      },
    })

    if (!product) {
      return NextResponse.json({ success: false, error: '상품을 찾을 수 없습니다.' }, { status: 404 })
    }

    await db.product.update({ where: { id: params.id }, data: { viewCount: { increment: 1 } } })

    // 현재 사용자가 이미 찜했는지. 예전에는 개수만 내려줘서 상세 페이지가 하트를
    // 늘 🤍 로 시작했고, 이미 찜한 상품을 누르면 찜이 '해제'됐다(찜은 토글).
    const session = await getServerSession(authOptions)
    const userId = (session?.user as { id?: string } | undefined)?.id
    const liked = userId
      ? (await db.like.count({ where: { userId, productId: params.id } })) > 0
      : false

    return NextResponse.json({
      success: true,
      data: { ...product, likeCount: product._count.likes, chatCount: product._count.chats, liked },
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const product = await db.product.findUnique({ where: { id: params.id } })
    if (!product) return NextResponse.json({ success: false, error: '상품을 찾을 수 없습니다.' }, { status: 404 })

    const userId = (session.user as { id?: string }).id!
    if (product.sellerId !== userId) {
      return NextResponse.json({ success: false, error: '수정 권한이 없습니다.' }, { status: 403 })
    }

    const body = await req.json()
    const updated = await db.product.update({
      where: { id: params.id },
      data: {
        title: body.title,
        description: body.description,
        price: body.price != null ? Math.floor(body.price) : undefined,
        category: body.category,
        images: body.images,
        region: body.region,
      },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const product = await db.product.findUnique({ where: { id: params.id } })
    if (!product) return NextResponse.json({ success: false, error: '상품을 찾을 수 없습니다.' }, { status: 404 })

    const userId = (session.user as { id?: string }).id!
    if (product.sellerId !== userId) {
      return NextResponse.json({ success: false, error: '삭제 권한이 없습니다.' }, { status: 403 })
    }

    await db.product.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
