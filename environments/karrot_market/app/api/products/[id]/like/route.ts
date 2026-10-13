import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const userId = (session.user as { id?: string }).id!
    const productId = params.id

    const product = await db.product.findUnique({ where: { id: productId } })
    if (!product) return NextResponse.json({ success: false, error: '상품을 찾을 수 없습니다.' }, { status: 404 })

    const existing = await db.like.findUnique({ where: { userId_productId: { userId, productId } } })

    if (existing) {
      await db.like.delete({ where: { userId_productId: { userId, productId } } })
      return NextResponse.json({ success: true, data: { liked: false } })
    } else {
      await db.like.create({ data: { userId, productId } })
      return NextResponse.json({ success: true, data: { liked: true } })
    }
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
