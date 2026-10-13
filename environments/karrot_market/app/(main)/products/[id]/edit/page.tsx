'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import { PRODUCT_CATEGORIES } from '@/lib/product-categories'

const CATEGORIES = ['디지털기기', '가구/인테리어', '의류', '도서', '스포츠/레저', '식물', '기타']

const UI_CATEGORIES = PRODUCT_CATEGORIES

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const [form, setForm] = useState({ title: '', description: '', price: '', category: '', region: '' })
  const [images, setImages] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/products/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          const p = d.data
          setForm({ title: p.title, description: p.description, price: String(p.price), category: p.category, region: p.region })
          setImages(p.images)
        }
      })
  }, [id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const res = await fetch(`/api/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, price: Number(form.price), images }),
    })
    const data = await res.json()
    setLoading(false)
    if (!data.success) setError(data.error ?? '수정 실패')
    else router.push(`/products/${id}`)
  }

  async function handleDelete() {
    if (!confirm('정말 삭제하시겠습니까?')) return
    await fetch(`/api/products/${id}`, { method: 'DELETE' })
    router.push('/products')
  }

  if (!session) return null

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <h1 className="text-lg font-bold flex-1">게시글 수정</h1>
        <button onClick={handleDelete} className="text-red-500 text-sm">삭제</button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-5" data-testid="edit-product-form">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">사진</label>
          <div className="flex gap-2 flex-wrap">
            {images.map((url, i) => (
              <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-200">
                <Image src={url} alt="" fill className="object-cover" />
                <button type="button" onClick={() => setImages(images.filter((_, j) => j !== i))}
                  className="absolute top-0.5 right-0.5 bg-black/50 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">×</button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">제목</label>
          <input data-testid="product-title-input" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-field" required />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">카테고리</label>
          <select data-testid="product-category-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field" required>
            <option value="">카테고리 선택</option>
            {UI_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">가격</label>
          <input data-testid="product-price-input" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="input-field" min="0" required />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">동네</label>
          <input data-testid="product-region-input" type="text" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="input-field" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
          <textarea data-testid="product-description-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field h-36 resize-none" required />
        </div>

        {error && <p data-testid="error-message" className="text-red-500 text-sm">{error}</p>}
        <button data-testid="submit-button" type="submit" disabled={loading} className="btn-karrot w-full py-3">
          {loading ? '수정 중...' : '수정 완료'}
        </button>
      </form>
    </div>
  )
}
