'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { useToast } from '@/components/Toast'
import { recordKarrotReport, recordKarrotLike } from '@/lib/benchmark-audit'

const STATUS_LABEL: Record<string, string> = { selling: '판매중', reserved: '예약중', sold: '거래완료' }
const STATUS_OPTIONS = ['selling', 'reserved', 'sold']

interface Product {
  id: string
  title: string
  description: string
  price: number
  category: string
  status: string
  images: string[]
  region: string
  negotiable: boolean
  viewCount: number
  likeCount: number
  createdAt: string
  sellerId: string
  seller: { id: string; name: string; avatar: string | null; region: string | null; temperature: number }
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const { showToast } = useToast()
  const [product, setProduct] = useState<Product | null>(null)
  const [liked, setLiked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [imgIdx, setImgIdx] = useState(0)
  const [statusChanging, setStatusChanging] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [showReport, setShowReport] = useState(false)
  const [showPriceOffer, setShowPriceOffer] = useState(false)
  const [offerPrice, setOfferPrice] = useState('')
  const [sendingOffer, setSendingOffer] = useState(false)

  const userId = (session?.user as { id?: string })?.id

  useEffect(() => {
    fetch(`/api/products/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setProduct(d.data)
          // 서버가 알려준 기존 찜 상태로 하트를 맞춘다
          setLiked(!!d.data.liked)
        }
        setLoading(false)
      })
  }, [id])

  async function handleLike() {
    if (!session) { router.push('/login'); return }
    const res = await fetch(`/api/products/${id}/like`, { method: 'POST' })
    const data = await res.json()
    if (data.success) {
      setLiked(data.data.liked)
      setProduct((p) => p ? { ...p, likeCount: p.likeCount + (data.data.liked ? 1 : -1) } : p)
      if (data.data.liked && product) {
        recordKarrotLike({ productTitle: product.title })
      }
    }
  }

  async function handleChat() {
    if (!session) { router.push('/login'); return }
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: id }),
    })
    const data = await res.json()
    if (data.success) router.push(`/chat/${data.data.id}`)
  }

  async function handlePriceOffer() {
    if (!session) { router.push('/login'); return }
    const price = parseInt(offerPrice.replace(/,/g, ''))
    if (!price || price <= 0) { showToast('올바른 가격을 입력해주세요.', 'error'); return }
    setSendingOffer(true)
    // 채팅방 생성 또는 기존 채팅방 가져오기
    const chatRes = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: id }),
    })
    const chatData = await chatRes.json()
    if (!chatData.success) { showToast('채팅 시작에 실패했습니다.', 'error'); setSendingOffer(false); return }

    // 가격 제안 메시지 전송
    await fetch(`/api/chat/${chatData.data.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: String(price), type: 'price_offer' }),
    })

    setSendingOffer(false)
    setShowPriceOffer(false)
    setOfferPrice('')
    showToast('가격 제안을 보냈습니다!', 'success')
    router.push(`/chat/${chatData.data.id}`)
  }

  async function handleStatusChange(status: string) {
    setStatusChanging(true)
    const res = await fetch(`/api/products/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const data = await res.json()
    if (data.success) {
      setProduct((p) => p ? { ...p, status } : p)
      showToast('거래 상태가 변경되었습니다.', 'success')
    }
    setStatusChanging(false)
  }

  async function handleReport() {
    if (!reportReason.trim()) return
    await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: id, reportedId: product?.sellerId, reason: reportReason }),
    })
    if (product) {
      recordKarrotReport({ productTitle: product.title })
    }
    setShowReport(false)
    setReportReason('')
    showToast('신고가 접수되었습니다.', 'success')
  }

  if (loading) return <div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>
  if (!product) return (
    <div className="flex flex-col items-center py-20 text-gray-400">
      <p data-testid="not-found">상품을 찾을 수 없습니다.</p>
      <Link href="/products" className="text-karrot mt-2">목록으로</Link>
    </div>
  )

  const isSeller = userId === product.sellerId

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-14 z-40 bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <div className="flex-1" />
        {isSeller && (
          <Link href={`/products/${id}/edit`} className="text-sm text-gray-600 hover:text-karrot">수정</Link>
        )}
      </div>

      {product.images.length > 0 ? (
        <div className="relative w-full aspect-square bg-gray-100">
          <Image src={product.images[imgIdx]} alt={product.title} fill className="object-cover" />
          {product.images.length > 1 && (
            <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
              {product.images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setImgIdx(i)}
                  className={`w-2 h-2 rounded-full transition-colors ${i === imgIdx ? 'bg-white' : 'bg-white/50'}`}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full aspect-square bg-gray-100 flex items-center justify-center text-6xl">📦</div>
      )}

      <div className="p-4 border-b border-gray-100">
        <Link href={`/profile/${product.seller.id}`} className="flex items-center gap-3 hover:bg-gray-50 rounded-lg -mx-1 px-1 py-2">
          <div className="w-10 h-10 rounded-full bg-karrot-bg flex items-center justify-center text-lg overflow-hidden">
            {product.seller.avatar ? (
              <Image src={product.seller.avatar} alt={product.seller.name} width={40} height={40} className="object-cover" />
            ) : '🥕'}
          </div>
          <div>
            <p className="font-medium">{product.seller.name}</p>
            <p className="text-xs text-gray-500">{product.seller.region ?? '동네 미설정'}</p>
          </div>
          <div className="ml-auto text-right">
            <span
              data-testid="temperature"
              className={`text-sm font-bold ${product.seller.temperature >= 38 ? 'text-orange-500' : 'text-blue-500'}`}
            >
              {product.seller.temperature.toFixed(1)}°C
            </span>
            <p className="text-xs text-gray-400">매너온도</p>
          </div>
        </Link>
      </div>

      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <span
            data-testid="product-status"
            className={`text-xs px-2 py-0.5 rounded font-medium ${
              product.status === 'selling' ? 'bg-karrot-bg text-karrot'
              : product.status === 'reserved' ? 'bg-blue-100 text-blue-700'
              : 'bg-gray-200 text-gray-600'
            }`}
          >
            {STATUS_LABEL[product.status]}
          </span>
          <span className="text-xs text-gray-400">{product.category}</span>
          {product.negotiable && (
            <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-700 font-medium">가격 협의 가능</span>
          )}
        </div>
        <h1 data-testid="product-title" className="text-xl font-bold">{product.title}</h1>
        <p className="text-xs text-gray-400 mt-1">
          {product.region} · {new Date(product.createdAt).toLocaleDateString('ko-KR')} · 조회 {product.viewCount}
        </p>
        <p data-testid="product-description" className="mt-4 text-gray-700 leading-relaxed whitespace-pre-wrap">{product.description}</p>

        <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
          <span>❤️ 관심 {product.likeCount}</span>
        </div>
      </div>

      {isSeller && (
        <div className="px-4 pb-4">
          <p className="text-sm font-medium text-gray-700 mb-2">거래 상태 변경</p>
          <div className="flex gap-2" data-testid="status-change">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s}
                data-testid={`status-${s}`}
                onClick={() => handleStatusChange(s)}
                disabled={statusChanging || product.status === s}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  product.status === s
                    ? 'bg-karrot text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 가격 제안 모달 */}
      {showPriceOffer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end" onClick={() => setShowPriceOffer(false)}>
          <div className="bg-white w-full max-w-2xl mx-auto rounded-t-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-4">💰 가격 제안</h3>
            <p className="text-sm text-gray-500 mb-3">현재 가격: {product.price.toLocaleString()}원</p>
            <div className="relative mb-4">
              <input
                data-testid="price-offer-modal-input"
                type="number"
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                className="input-field pr-8"
                placeholder="제안 가격 입력"
                min="0"
              />
              <span className="absolute right-3 top-2.5 text-gray-500 text-sm">원</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowPriceOffer(false)} className="btn-outline flex-1">취소</button>
              <button
                data-testid="price-offer-submit"
                onClick={handlePriceOffer}
                disabled={sendingOffer}
                className="btn-karrot flex-1"
              >
                {sendingOffer ? '전송 중...' : '제안 보내기'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 flex items-center gap-3 max-w-2xl mx-auto">
        <button
          data-testid="like-button"
          onClick={handleLike}
          className={`p-2 rounded-lg border transition-colors ${liked ? 'border-red-400 text-red-500' : 'border-gray-300 text-gray-500 hover:border-gray-400'}`}
        >
          {liked ? '❤️' : '🤍'}
        </button>
        <div className="flex-1">
          <p data-testid="product-price" className="font-bold text-lg">{product.price.toLocaleString()}원</p>
          {product.negotiable && <p className="text-xs text-green-600">가격 협의 가능</p>}
        </div>
        {!isSeller ? (
          <div className="flex gap-2">
            {product.negotiable && product.status === 'selling' && (
              <button
                data-testid="price-offer-button"
                onClick={() => setShowPriceOffer(true)}
                className="btn-outline px-4"
              >
                가격 제안
              </button>
            )}
            <button
              data-testid="chat-button"
              onClick={handleChat}
              className="btn-karrot px-6"
            >
              채팅하기
            </button>
          </div>
        ) : null}
        {session && !isSeller && (
          <button
            data-testid="report-button"
            onClick={() => setShowReport(true)}
            className="text-xs text-gray-400 hover:text-red-500"
          >
            신고
          </button>
        )}
      </div>

      {showReport && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end" onClick={() => setShowReport(false)}>
          <div className="bg-white w-full max-w-2xl mx-auto rounded-t-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-4">신고 사유</h3>
            <textarea
              data-testid="report-reason-input"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="input-field h-28 resize-none"
              placeholder="신고 사유를 입력해주세요."
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowReport(false)} className="btn-outline flex-1">취소</button>
              <button data-testid="report-submit-button" onClick={handleReport} className="btn-karrot flex-1">신고하기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
