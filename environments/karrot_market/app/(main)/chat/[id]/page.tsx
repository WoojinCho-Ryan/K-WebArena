'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { useToast } from '@/components/Toast'
import { recordKarrotSentMessage } from '@/lib/benchmark-audit'

interface Message {
  id: string
  text: string
  type: string
  imageUrl: string | null
  createdAt: string
  sender: { id: string; name: string; avatar: string | null }
}

interface ChatInfo {
  id: string
  buyerId: string
  sellerId: string
  buyer: { id: string; name: string; avatar: string | null }
  seller: { id: string; name: string; avatar: string | null }
  product: {
    id: string; title: string; price: number; images: string[]
    status: string; negotiable: boolean
  }
}

const STATUS_LABEL: Record<string, string> = { selling: '판매중', reserved: '예약중', sold: '거래완료' }

function PriceOfferCard({ msg, isMe, isSeller, onAccept }: {
  msg: Message; isMe: boolean; isSeller: boolean
  onAccept?: (price: number) => void
}) {
  const price = Number(msg.text)
  return (
    <div className={`max-w-[70%] ${isMe ? 'ml-auto' : ''}`}>
      <div className="bg-white border-2 border-karrot rounded-2xl p-4 text-sm shadow-sm">
        <p className="font-bold text-karrot mb-1">💰 가격 제안</p>
        <p className="text-2xl font-bold text-gray-900">{price.toLocaleString()}원</p>
        {!isMe && isSeller && onAccept && (
          <button
            data-testid="accept-price-offer"
            onClick={() => onAccept(price)}
            className="mt-3 w-full btn-karrot text-sm py-1.5"
          >
            제안 수락
          </button>
        )}
        {isMe && <p className="text-xs text-gray-400 mt-2">가격 제안 전송됨</p>}
      </div>
      <p className="text-xs text-gray-400 mt-1 text-right">
        {new Date(msg.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
      </p>
    </div>
  )
}

export default function ChatRoomPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const { showToast } = useToast()
  const [chatInfo, setChatInfo] = useState<ChatInfo | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [showPriceOffer, setShowPriceOffer] = useState(false)
  const [offerPrice, setOfferPrice] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const userId = (session?.user as { id?: string })?.id

  const fetchMessages = () =>
    fetch(`/api/chat/${id}/messages`)
      .then((r) => r.json())
      .then((d) => { if (d.success) setMessages(d.data) })

  useEffect(() => {
    fetch(`/api/chat/${id}`)
      .then((r) => r.json())
      .then((d) => { if (d.success) setChatInfo(d.data) })

    fetchMessages()
    const interval = setInterval(fetchMessages, 3000)
    return () => clearInterval(interval)
  }, [id])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    const res = await fetch(`/api/chat/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, type: 'text' }),
    })
    const data = await res.json()
    if (data.success) {
      setMessages((prev) => [...prev, data.data])
      if (chatInfo?.product) {
        recordKarrotSentMessage({
          productTitle: chatInfo.product.title,
          text,
          type: 'text',
        })
      }
      setText('')
    }
    setSending(false)
  }

  async function handleImageSend(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingImage(true)
    const fd = new FormData()
    fd.append('file', file)
    const uploadRes = await fetch('/api/upload', { method: 'POST', body: fd })
    const uploadData = await uploadRes.json()
    if (!uploadData.success) {
      showToast('이미지 업로드에 실패했습니다.', 'error')
      setUploadingImage(false)
      return
    }
    const res = await fetch(`/api/chat/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '', type: 'image', imageUrl: uploadData.data.url }),
    })
    const data = await res.json()
    if (data.success) setMessages((prev) => [...prev, data.data])
    setUploadingImage(false)
    e.target.value = ''
  }

  async function handlePriceOffer() {
    const price = parseInt(offerPrice.replace(/,/g, ''))
    if (!price || price <= 0) { showToast('올바른 가격을 입력해주세요.', 'error'); return }
    setSending(true)
    const res = await fetch(`/api/chat/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: String(price), type: 'price_offer' }),
    })
    const data = await res.json()
    if (data.success) {
      setMessages((prev) => [...prev, data.data])
      if (chatInfo?.product) {
        recordKarrotSentMessage({
          productTitle: chatInfo.product.title,
          text: String(price),
          type: 'price_offer',
        })
      }
      setShowPriceOffer(false)
      setOfferPrice('')
      showToast('가격 제안을 보냈습니다.', 'success')
    }
    setSending(false)
  }

  async function handleAcceptOffer(price: number) {
    showToast(`${price.toLocaleString()}원 제안을 수락했습니다.`, 'success')
    // 수락 메시지 전송
    await fetch(`/api/chat/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `${price.toLocaleString()}원에 거래하겠습니다! 😊`, type: 'text' }),
    })
    fetchMessages()
  }

  const isSeller = userId === chatInfo?.sellerId
  const otherUser = isSeller ? chatInfo?.buyer : chatInfo?.seller

  return (
    <div className="bg-white min-h-screen flex flex-col">
      {/* 상단 헤더 */}
      <div className="sticky top-14 z-40 bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <div className="w-8 h-8 rounded-full bg-karrot-bg flex items-center justify-center overflow-hidden flex-shrink-0">
          {otherUser?.avatar ? (
            <Image src={otherUser.avatar} alt={otherUser.name ?? ''} width={32} height={32} className="object-cover" />
          ) : '🥕'}
        </div>
        {otherUser?.id ? (
          <Link href={`/profile/${otherUser.id}`} className="font-bold flex-1 hover:underline" data-testid="chat-partner-name">
            {otherUser.name ?? '상대방'}
          </Link>
        ) : (
          <h1 className="font-bold flex-1">{otherUser?.name ?? '상대방'}</h1>
        )}
      </div>

      {/* 상품 정보 바 */}
      {chatInfo?.product && (
        <Link
          href={`/products/${chatInfo.product.id}`}
          data-testid="chat-product-bar"
          className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 bg-gray-50 hover:bg-gray-100 transition-colors"
        >
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-200 flex-shrink-0">
            {chatInfo.product.images[0] ? (
              <Image src={chatInfo.product.images[0]} alt={chatInfo.product.title} width={48} height={48} className="object-cover w-full h-full" />
            ) : <span className="w-full h-full flex items-center justify-center">📦</span>}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{chatInfo.product.title}</p>
            <p className="text-xs text-gray-500">
              {chatInfo.product.price.toLocaleString()}원
              {chatInfo.product.negotiable && ' · 가격 협의 가능'}
            </p>
          </div>
          <span className={`text-xs px-2 py-0.5 rounded font-medium flex-shrink-0 ${
            chatInfo.product.status === 'selling' ? 'bg-karrot-bg text-karrot'
            : chatInfo.product.status === 'reserved' ? 'bg-blue-100 text-blue-700'
            : 'bg-gray-200 text-gray-500'
          }`}>
            {STATUS_LABEL[chatInfo.product.status]}
          </span>
        </Link>
      )}

      {/* 메시지 목록 */}
      <div data-testid="message-list" className="flex-1 overflow-y-auto px-4 py-4 space-y-3 pb-24">
        {messages.map((msg) => {
          const isMe = msg.sender.id === userId
          if (msg.type === 'price_offer') {
            return (
              <div key={msg.id} data-testid="message-item" className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <PriceOfferCard
                  msg={msg}
                  isMe={isMe}
                  isSeller={isSeller}
                  onAccept={handleAcceptOffer}
                />
              </div>
            )
          }
          return (
            <div key={msg.id} data-testid="message-item" className={`flex gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
              {!isMe && (
                <div className="w-8 h-8 rounded-full bg-karrot-bg flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {msg.sender.avatar ? (
                    <Image src={msg.sender.avatar} alt={msg.sender.name} width={32} height={32} className="object-cover" />
                  ) : '🥕'}
                </div>
              )}
              <div className={`max-w-[70%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                {!isMe && <p className="text-xs text-gray-500">{msg.sender.name}</p>}
                {msg.type === 'image' && msg.imageUrl ? (
                  <div className="rounded-2xl overflow-hidden max-w-[200px]">
                    <Image src={msg.imageUrl} alt="이미지" width={200} height={200} className="object-cover" />
                  </div>
                ) : (
                  <div className={`px-3 py-2 rounded-2xl text-sm ${
                    isMe ? 'bg-karrot text-white rounded-tr-sm' : 'bg-gray-100 text-gray-900 rounded-tl-sm'
                  }`}>
                    {msg.text}
                  </div>
                )}
                <p className="text-xs text-gray-400">
                  {new Date(msg.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* 입력 바 */}
      <div className="fixed bottom-0 left-0 right-0 max-w-2xl mx-auto bg-white border-t border-gray-200 z-10">
        {/* 가격 제안 모달 */}
        {showPriceOffer && (
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <p className="text-sm font-medium text-gray-700 mb-2">💰 가격 제안</p>
            <div className="flex gap-2">
              <input
                data-testid="price-offer-input"
                type="number"
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder="제안할 가격 입력"
                className="input-field flex-1 text-sm py-1.5"
                min="0"
              />
              <button
                data-testid="price-offer-cancel"
                onClick={() => setShowPriceOffer(false)}
                className="btn-outline text-sm px-3 py-1.5"
              >
                취소
              </button>
              <button
                data-testid="price-offer-send"
                onClick={handlePriceOffer}
                disabled={sending}
                className="btn-karrot text-sm px-3 py-1.5"
              >
                전송
              </button>
            </div>
          </div>
        )}
        <form onSubmit={handleSend} className="px-4 py-3 flex gap-2 items-center">
          {/* 이미지 첨부 버튼 */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingImage}
            className="text-gray-400 hover:text-karrot text-xl flex-shrink-0"
            data-testid="image-send-button"
            title="이미지 전송"
          >
            {uploadingImage ? '⏳' : '🖼️'}
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSend} />

          {/* 가격 제안 버튼 (구매자만) */}
          {!isSeller && chatInfo?.product.negotiable && (
            <button
              type="button"
              data-testid="price-offer-button"
              onClick={() => setShowPriceOffer(!showPriceOffer)}
              className="text-gray-400 hover:text-karrot text-lg flex-shrink-0"
              title="가격 제안"
            >
              💰
            </button>
          )}

          <input
            data-testid="chat-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="메시지를 입력하세요"
            className="input-field flex-1"
          />
          <button
            data-testid="send-button"
            type="submit"
            disabled={!text.trim() || sending}
            className="btn-karrot px-4"
          >
            전송
          </button>
        </form>
      </div>
    </div>
  )
}
