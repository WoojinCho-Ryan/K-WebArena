import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get('category')
    const region = searchParams.get('region')
    const minPrice = searchParams.get('minPrice')
    const maxPrice = searchParams.get('maxPrice')
    const search = searchParams.get('search')
    const sort = searchParams.get('sort') ?? 'latest'
    const page = parseInt(searchParams.get('page') ?? '1')
    const limit = parseInt(searchParams.get('limit') ?? '20')

    const where: Record<string, unknown> = {}
    if (category) where.category = category
    if (region) where.region = { contains: region }
    if (search) {
      const tokens = search.trim().split(/\s+/).filter(Boolean)
      if (tokens.length > 1) {
        where.AND = tokens.map((token: string) => ({
          title: { contains: token, mode: 'insensitive' },
        }))
      } else {
        where.title = { contains: search, mode: 'insensitive' }
      }
    }
    if (minPrice || maxPrice) {
      where.price = {}
      if (minPrice) {
        const min = parseInt(minPrice)
        if (!isNaN(min)) (where.price as Record<string, number>).gte = min
      }
      if (maxPrice) {
        const max = parseInt(maxPrice)
        if (!isNaN(max)) (where.price as Record<string, number>).lte = max
      }
      if (Object.keys(where.price as object).length === 0) delete where.price
    }

    const orderBy =
      sort === 'price_asc' ? { price: 'asc' as const }
      : sort === 'price_desc' ? { price: 'desc' as const }
      : sort === 'popular' ? { viewCount: 'desc' as const }
      : { createdAt: 'desc' as const }

    const [products, total] = await Promise.all([
      db.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          seller: { select: { id: true, name: true, avatar: true, region: true } },
          _count: { select: { likes: true, chats: true } },
        },
      }),
      db.product.count({ where }),
    ])

    const data = products.map((p) => ({
      ...p,
      likeCount: p._count.likes,
      chatCount: p._count.chats,
      _count: undefined,
    }))

    return NextResponse.json({ success: true, data, total, page, limit })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })
    }

    const body = await req.json()
    const { title, description, price, category, images, region, negotiable } = body

    if (!title || !description || price == null || !category) {
      return NextResponse.json({ success: false, error: '필수 항목을 입력해주세요.' }, { status: 400 })
    }
    if (typeof price !== 'number' || price < 0) {
      return NextResponse.json({ success: false, error: '유효한 가격을 입력해주세요.' }, { status: 400 })
    }

    const userId = (session.user as { id?: string }).id!
    const user = await db.user.findUnique({ where: { id: userId } })

    const product = await db.product.create({
      data: {
        title,
        description,
        price: Math.floor(price),
        category,
        images: images ?? [],
        region: region || user?.region || '미설정',
        negotiable: negotiable === true,
        sellerId: userId,
      },
    })

    return NextResponse.json({ success: true, data: product }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
