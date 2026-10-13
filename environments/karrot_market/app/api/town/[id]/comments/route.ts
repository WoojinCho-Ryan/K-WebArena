import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { buildTownCommentTree } from '@/lib/town-comments'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const post = await db.townPost.findUnique({ where: { id: params.id } })
    if (!post) {
      return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 })
    }

    const comments = await db.townComment.findMany({
      where: { postId: params.id },
      include: {
        author: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: 'asc' },
    })

    return NextResponse.json({ success: true, data: buildTownCommentTree(comments) })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ success: false, error: 'Server error.' }, { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ success: false, error: 'Login required.' }, { status: 401 })
    }

    const { text, parentId } = await req.json()
    if (!text?.trim()) {
      return NextResponse.json({ success: false, error: 'Comment text is required.' }, { status: 400 })
    }

    const post = await db.townPost.findUnique({ where: { id: params.id } })
    if (!post) {
      return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 })
    }

    if (parentId) {
      const parent = await db.townComment.findUnique({ where: { id: parentId } })
      if (!parent || parent.postId !== params.id) {
        return NextResponse.json({ success: false, error: 'Invalid parent comment.' }, { status: 400 })
      }
    }

    const authorId = (session.user as { id?: string }).id!
    const comment = await db.townComment.create({
      data: {
        text: text.trim(),
        authorId,
        postId: params.id,
        ...(parentId ? { parentId } : {}),
      },
      include: {
        author: { select: { id: true, name: true, avatar: true } },
      },
    })

    return NextResponse.json({ success: true, data: { ...comment, replies: [] } }, { status: 201 })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ success: false, error: 'Server error.' }, { status: 500 })
  }
}
