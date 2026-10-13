import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get('category')
    const search = searchParams.get('search')?.trim()
    const page = parseInt(searchParams.get('page') ?? '1')
    const limit = parseInt(searchParams.get('limit') ?? '20')

    const where = {
      ...(category ? { category } : {}),
      ...(search ? {
        OR: [
          { title: { contains: search, mode: 'insensitive' as const } },
          { content: { contains: search, mode: 'insensitive' as const } },
        ],
      } : {}),
    }

    const [posts, total] = await Promise.all([
      db.townPost.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          author: { select: { id: true, name: true, avatar: true, region: true } },
          _count: { select: { comments: true } },
        },
      }),
      db.townPost.count({ where }),
    ])

    return NextResponse.json({ success: true, data: posts, total, page, limit })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { title, content, category } = await req.json()
    if (!title || !content || !category) {
      return NextResponse.json({ success: false, error: '필수 항목을 입력해주세요.' }, { status: 400 })
    }

    const authorId = (session.user as { id?: string }).id!
    const post = await db.townPost.create({
      data: { title, content, category, authorId },
      include: { author: { select: { id: true, name: true, avatar: true } } },
    })

    return NextResponse.json({ success: true, data: post }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
