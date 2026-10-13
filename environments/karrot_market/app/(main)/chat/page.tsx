'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'

interface Chat {
  id: string
  buyer: { id: string; name: string; avatar: string | null }
  seller: { id: string; name: string; avatar: string | null }
  product: { id: string; title: string; price: number; images: string[]; status: string }
  messages: { text: string; createdAt: string }[]
  updatedAt: string
}

export default function ChatListPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [chats, setChats] = useState<Chat[]>([])
  const [loading, setLoading] = useState(true)

  const userId = (session?.user as { id?: string })?.id

  useEffect(() => {
    if (status === 'unauthenticated') { router.push('/login'); return }
    if (status !== 'authenticated') return
    fetch('/api/chat')
      .then((r) => r.json())
      .then((d) => { if (d.success) setChats(d.data); setLoading(false) })
  }, [status, router])

  if (loading) return <div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100">
        <h1 className="text-lg font-bold">채팅</h1>
      </div>

      <div data-testid="chat-list" className="divide-y divide-gray-100">
        {chats.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-gray-400">
            <span className="text-5xl mb-3">💬</span>
            <p>채팅 내역이 없습니다.</p>
          </div>
        ) : (
          chats.map((chat) => {
            const other = chat.buyer.id === userId ? chat.seller : chat.buyer
            const lastMsg = chat.messages[0]
            return (
              <Link key={chat.id} href={`/chat/${chat.id}`} data-testid="chat-item">
                <div className="flex gap-3 p-4 hover:bg-gray-50 transition-colors">
                  <div className="w-12 h-12 rounded-full bg-karrot-bg flex items-center justify-center overflow-hidden flex-shrink-0">
                    {other.avatar ? (
                      <Image src={other.avatar} alt={other.name} width={48} height={48} className="object-cover" />
                    ) : <span>🥕</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <p className="font-medium">{other.name}</p>
                      <p className="text-xs text-gray-400">{lastMsg ? new Date(lastMsg.createdAt).toLocaleDateString('ko-KR') : ''}</p>
                    </div>
                    <p className="text-sm text-gray-500 truncate">{lastMsg?.text ?? '메시지가 없습니다.'}</p>
                    <p className="text-xs text-gray-400 mt-0.5 truncate">{chat.product.title}</p>
                  </div>
                  {chat.product.images[0] && (
                    <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                      <Image src={chat.product.images[0]} alt="" width={48} height={48} className="object-cover w-full h-full" />
                    </div>
                  )}
                </div>
              </Link>
            )
          })
        )}
      </div>
    </div>
  )
}
