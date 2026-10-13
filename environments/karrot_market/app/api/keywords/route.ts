import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(_req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const userId = (session.user as { id?: string }).id!
    const keywords = await db.keyword.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })
    return NextResponse.json({ success: true, data: keywords })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { word } = await req.json()
    if (!word?.trim()) return NextResponse.json({ success: false, error: '키워드를 입력해주세요.' }, { status: 400 })

    const userId = (session.user as { id?: string }).id!
    const keyword = await db.keyword.create({ data: { word: word.trim(), userId } })
    return NextResponse.json({ success: true, data: keyword }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const { id } = await req.json()
    if (!id) return NextResponse.json({ success: false, error: 'ID가 필요합니다.' }, { status: 400 })

    const userId = (session.user as { id?: string }).id!
    const keyword = await db.keyword.findUnique({ where: { id } })
    if (!keyword || keyword.userId !== userId) {
      return NextResponse.json({ success: false, error: '키워드를 찾을 수 없습니다.' }, { status: 404 })
    }

    await db.keyword.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
