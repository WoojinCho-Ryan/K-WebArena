import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { generateSellerReply, buildSellerSystemPrompt, type AiMessage } from '@/lib/seller-ai'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const userId = (session.user as { id?: string }).id!
    const chat = await db.chat.findUnique({ where: { id: params.id } })
    if (!chat) return NextResponse.json({ success: false, error: '채팅방을 찾을 수 없습니다.' }, { status: 404 })
    if (chat.buyerId !== userId && chat.sellerId !== userId) {
      return NextResponse.json({ success: false, error: '접근 권한이 없습니다.' }, { status: 403 })
    }

    const messages = await db.message.findMany({
      where: { chatId: params.id },
      include: { sender: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: 'asc' },
    })

    return NextResponse.json({ success: true, data: messages })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 })

    const body = await req.json()
    const { text, type = 'text', imageUrl } = body

    const userId = (session.user as { id?: string }).id!
    const chat = await db.chat.findUnique({ where: { id: params.id } })
    if (!chat) return NextResponse.json({ success: false, error: '채팅방을 찾을 수 없습니다.' }, { status: 404 })
    if (chat.buyerId !== userId && chat.sellerId !== userId) {
      return NextResponse.json({ success: false, error: '접근 권한이 없습니다.' }, { status: 403 })
    }

    if (type === 'image' && !imageUrl) {
      return NextResponse.json({ success: false, error: '이미지 URL이 필요합니다.' }, { status: 400 })
    }
    if (type !== 'image' && !text?.trim()) {
      return NextResponse.json({ success: false, error: '메시지를 입력해주세요.' }, { status: 400 })
    }

    const [message] = await db.$transaction([
      db.message.create({
        data: {
          text: type === 'image' ? '' : text.trim(),
          type,
          imageUrl: imageUrl ?? null,
          senderId: userId,
          chatId: params.id,
        },
        include: { sender: { select: { id: true, name: true, avatar: true } } },
      }),
      db.chat.update({ where: { id: params.id }, data: { updatedAt: new Date() } }),
    ])

    // 구매자가 보낸 메시지일 때 AI 판매자 자동응답
    if (userId === chat.buyerId && type !== 'image') {
      // 응답을 기다리지 않고 비동기로 처리 (클라이언트는 폴링으로 수신)
      setImmediate(async () => {
        try {
          // 채팅 히스토리 + 상품/판매자 정보 조회
          const [allMessages, fullChat] = await Promise.all([
            db.message.findMany({
              where: { chatId: params.id },
              orderBy: { createdAt: 'asc' },
              select: { text: true, type: true, senderId: true },
            }),
            db.chat.findUnique({
              where: { id: params.id },
              include: {
                seller: { select: { name: true, region: true } },
                product: { select: { title: true, price: true, description: true, negotiable: true, personaId: true } },
              },
            }),
          ])

          if (!fullChat) return

          // Vertex AI 형식으로 변환 (user = 구매자, model = 판매자)
          const aiMessages: AiMessage[] = allMessages
            .filter((m) => m.type !== 'image' && m.text.trim())
            .map((m) => ({
              role: (m.senderId === chat.buyerId ? 'user' : 'model') as 'user' | 'model',
              parts: [{ text: m.text }],
            }))
            // 연속 동일 role 제거 (Vertex AI 요구사항)
            .filter((m, i, arr) => i === 0 || m.role !== arr[i - 1].role)

          if (aiMessages.length === 0 || aiMessages[aiMessages.length - 1].role !== 'user') return

          const systemPrompt = buildSellerSystemPrompt(fullChat.seller, fullChat.product)
          const reply = await generateSellerReply(systemPrompt, aiMessages)

          await db.message.create({
            data: {
              text: reply,
              type: 'text',
              senderId: chat.sellerId,
              chatId: params.id,
            },
          })
          await db.chat.update({ where: { id: params.id }, data: { updatedAt: new Date() } })
        } catch (err) {
          console.error('[seller-ai] 자동응답 실패:', err)
        }
      })
    }

    return NextResponse.json({ success: true, data: message }, { status: 201 })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ success: false, error: '서버 오류' }, { status: 500 })
  }
}
