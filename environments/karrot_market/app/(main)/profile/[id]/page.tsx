'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { useToast } from '@/components/Toast'
import { recordKarrotReview } from '@/lib/benchmark-audit'

interface ProductSummary {
  id: string; title: string; price: number; images: string[]
  status: string; region: string; createdAt: string
  _count: { likes: number }
}

interface UserProfile {
  id: string
  name: string
  avatar: string | null
  region: string | null
  temperature: number
  createdAt: string
  _count: { products: number; writtenReviews: number }
  receivedReviews: {
    id: string; score: number; text: string; createdAt: string
    reviewer: { id: string; name: string; avatar: string | null }
  }[]
  products: ProductSummary[]
}

const STATUS_LABEL: Record<string, string> = { selling: '판매중', reserved: '예약중', sold: '거래완료' }

function TemperatureBar({ temp }: { temp: number }) {
  const pct = Math.max(0, Math.min(100, ((temp - 30) / 50) * 100))
  const color = temp >= 38 ? '#FF6F0F' : temp >= 36.5 ? '#FFC107' : '#4DB6AC'
  return (
    <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  )
}

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const { showToast } = useToast()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [reviewForm, setReviewForm] = useState({ score: 5, text: '' })
  const [showReview, setShowReview] = useState(false)
  const [showBlock, setShowBlock] = useState(false)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'reviews' | 'products'>('products')

  const myId = (session?.user as { id?: string })?.id
  const isMe = myId === id

  useEffect(() => {
    fetch(`/api/users/${id}`)
      .then((r) => r.json())
      .then((d) => { if (d.success) setUser(d.data); setLoading(false) })
  }, [id])

  async function handleReview() {
    if (!reviewForm.text.trim()) return
    await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revieweeId: id, ...reviewForm }),
    })
    recordKarrotReview({
      revieweeName: user?.name ?? '',
      score: reviewForm.score,
      text: reviewForm.text,
    })
    setShowReview(false)
    setReviewForm({ score: 5, text: '' })
    const d = await (await fetch(`/api/users/${id}`)).json()
    if (d.success) setUser(d.data)
    showToast('후기가 등록되었습니다.', 'success')
  }

  async function handleBlock() {
    await fetch('/api/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blockedId: id }),
    })
    setShowBlock(false)
    showToast('차단되었습니다.', 'success')
    router.push('/products')
  }

  if (loading) return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-14 z-40 bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <h1 className="font-bold flex-1">프로필</h1>
      </div>
      <div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>
    </div>
  )

  if (!user) return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-14 z-40 bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <h1 className="font-bold flex-1">프로필</h1>
      </div>
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <span className="text-5xl">😕</span>
        <p className="text-gray-500 font-medium">사용자를 찾을 수 없습니다.</p>
        <Link href="/products" className="btn-karrot text-sm py-2 px-4">홈으로</Link>
      </div>
    </div>
  )

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-14 z-40 bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <h1 className="font-bold flex-1">프로필</h1>
        {isMe && <Link href="/profile/edit" className="text-sm text-karrot">수정</Link>}
        {!isMe && session && (
          <button onClick={() => setShowBlock(true)} className="text-xs text-gray-400 hover:text-red-500">차단</button>
        )}
      </div>

      <div className="p-6 flex flex-col items-center border-b border-gray-100">
        <div className="w-20 h-20 rounded-full bg-karrot-bg flex items-center justify-center text-3xl overflow-hidden mb-3">
          {user.avatar ? (
            <Image src={user.avatar} alt={user.name} width={80} height={80} className="object-cover" />
          ) : '🥕'}
        </div>
        <h2 data-testid="user-name" className="text-xl font-bold">{user.name}</h2>
        <p data-testid="user-region" className="text-sm text-gray-500 mt-1">{user.region ?? '동네 미설정'}</p>

        <div className="w-full mt-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-500">매너온도</span>
            <span
              data-testid="temperature-value"
              className="font-bold"
              style={{ color: user.temperature >= 38 ? '#FF6F0F' : user.temperature >= 36.5 ? '#FFC107' : '#4DB6AC' }}
            >
              {user.temperature.toFixed(1)}°C
            </span>
          </div>
          <TemperatureBar temp={user.temperature} />
        </div>

        <div className="flex gap-6 mt-4 text-center">
          <div>
            <p className="font-bold text-lg">{user._count.products}</p>
            <p className="text-xs text-gray-500">판매상품</p>
          </div>
          <div>
            <p className="font-bold text-lg">{user.receivedReviews.length}</p>
            <p className="text-xs text-gray-500">받은 후기</p>
          </div>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex border-b border-gray-100">
        <button
          onClick={() => setActiveTab('products')}
          className={`flex-1 py-3 text-sm font-medium transition-colors ${
            activeTab === 'products' ? 'text-karrot border-b-2 border-karrot' : 'text-gray-400'
          }`}
        >
          판매 상품 ({user._count.products})
        </button>
        <button
          onClick={() => setActiveTab('reviews')}
          className={`flex-1 py-3 text-sm font-medium transition-colors ${
            activeTab === 'reviews' ? 'text-karrot border-b-2 border-karrot' : 'text-gray-400'
          }`}
        >
          받은 후기 ({user.receivedReviews.length})
        </button>
      </div>

      {activeTab === 'products' && (
        <div className="p-4">
          {user.products.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">등록된 상품이 없습니다.</p>
          ) : (
            <div data-testid="seller-products" className="grid grid-cols-2 gap-3">
              {user.products.map((p) => (
                <Link key={p.id} href={`/products/${p.id}`} data-testid="seller-product-item">
                  <div className="rounded-xl overflow-hidden border border-gray-100 hover:border-gray-200 transition-colors">
                    <div className="aspect-square bg-gray-100 relative">
                      {p.images[0] ? (
                        <Image src={p.images[0]} alt={p.title} fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-2xl text-gray-300">📦</div>
                      )}
                      {p.status !== 'selling' && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <span className="text-white text-xs font-bold">{STATUS_LABEL[p.status]}</span>
                        </div>
                      )}
                    </div>
                    <div className="p-2">
                      <p className="text-sm font-medium text-gray-900 truncate">{p.title}</p>
                      <p className="text-sm font-bold mt-0.5">{p.price.toLocaleString()}원</p>
                      <p className="text-xs text-gray-400 mt-0.5">{p._count.likes > 0 && `❤️ ${p._count.likes}`}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="p-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold">받은 매너 후기</h3>
            {session && !isMe && (
              <button
                data-testid="write-review-button"
                onClick={() => setShowReview(true)}
                className="btn-karrot text-sm py-1.5 px-3"
              >
                후기 쓰기
              </button>
            )}
          </div>

          <div data-testid="review-list" className="space-y-3">
            {user.receivedReviews.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-8">아직 받은 후기가 없습니다.</p>
            ) : (
              user.receivedReviews.map((r) => (
                <div key={r.id} data-testid="review-item" className="card p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-karrot-bg flex items-center justify-center overflow-hidden">
                      {r.reviewer.avatar ? (
                        <Image src={r.reviewer.avatar} alt={r.reviewer.name} width={32} height={32} className="object-cover" />
                      ) : '🥕'}
                    </div>
                    <p className="text-sm font-medium">{r.reviewer.name}</p>
                    <span className="text-yellow-400">{'★'.repeat(r.score)}{'☆'.repeat(5 - r.score)}</span>
                  </div>
                  <p className="text-sm text-gray-700">{r.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {showReview && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end" onClick={() => setShowReview(false)}>
          <div className="bg-white w-full max-w-2xl mx-auto rounded-t-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-4">거래 후기 작성</h3>
            <div className="flex gap-2 mb-4">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  data-testid={`score-${s}`}
                  onClick={() => setReviewForm({ ...reviewForm, score: s })}
                  className={`flex-1 py-2 rounded-lg text-lg transition-colors ${reviewForm.score >= s ? 'text-yellow-400' : 'text-gray-300'}`}
                >★</button>
              ))}
            </div>
            <textarea
              data-testid="review-text-input"
              value={reviewForm.text}
              onChange={(e) => setReviewForm({ ...reviewForm, text: e.target.value })}
              className="input-field h-28 resize-none"
              placeholder="거래 후기를 작성해주세요."
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowReview(false)} className="btn-outline flex-1">취소</button>
              <button data-testid="submit-review-button" onClick={handleReview} className="btn-karrot flex-1">후기 등록</button>
            </div>
          </div>
        </div>
      )}

      {showBlock && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center px-4" onClick={() => setShowBlock(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-2">사용자 차단</h3>
            <p className="text-sm text-gray-600 mb-4">이 사용자를 차단하시겠습니까?</p>
            <div className="flex gap-2">
              <button onClick={() => setShowBlock(false)} className="btn-outline flex-1">취소</button>
              <button data-testid="block-confirm-button" onClick={handleBlock} className="bg-red-500 text-white font-semibold py-2 px-4 rounded-lg flex-1">차단</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
