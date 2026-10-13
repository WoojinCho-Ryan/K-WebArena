'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import { PRODUCT_CATEGORIES } from '@/lib/product-categories'
import { recordKarrotCreatedProduct } from '@/lib/benchmark-audit'

const CATEGORIES = ['디지털기기', '가구/인테리어', '의류', '도서', '스포츠/레저', '식물', '기타']

const UI_CATEGORIES = PRODUCT_CATEGORIES

export default function NewProductPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [form, setForm] = useState({ title: '', description: '', price: '', category: '', region: '', negotiable: false })
  const [images, setImages] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <p>로그인이 필요합니다.</p>
      </div>
    )
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return
    setUploading(true)
    const uploaded: string[] = []
    for (const file of Array.from(files)) {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (data.success) uploaded.push(data.data.url)
    }
    setImages((prev) => [...prev, ...uploaded])
    setUploading(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.title || !form.description || !form.price || !form.category) {
      setError('필수 항목을 모두 입력해주세요.')
      return
    }
    setLoading(true)
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, price: Number(form.price), images, negotiable: form.negotiable }),
    })
    const data = await res.json()
    setLoading(false)
    if (!data.success) {
      setError(data.error ?? '등록에 실패했습니다.')
    } else {
      recordKarrotCreatedProduct({
        title: form.title,
        category: form.category,
        price: Number(form.price),
      })
      router.push(`/products/${data.data.id}`)
    }
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600 hover:text-gray-900">←</button>
        <h1 className="text-lg font-bold">중고거래 글쓰기</h1>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-5" data-testid="product-form">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">사진</label>
          <div className="flex gap-2 flex-wrap">
            {images.map((url, i) => (
              <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-200">
                <Image src={url} alt={`이미지 ${i + 1}`} fill className="object-cover" />
                <button
                  type="button"
                  onClick={() => setImages(images.filter((_, j) => j !== i))}
                  className="absolute top-0.5 right-0.5 bg-black/50 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center"
                >×</button>
              </div>
            ))}
            <label
              data-testid="product-image-upload"
              className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-karrot text-gray-400 hover:text-karrot transition-colors"
            >
              <span className="text-2xl">+</span>
              <span className="text-xs mt-1">{uploading ? '업로드중' : `${images.length}/10`}</span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} disabled={uploading || images.length >= 10} />
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">제목 *</label>
          <input
            data-testid="product-title-input"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input-field"
            placeholder="글 제목을 입력하세요"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">카테고리 *</label>
          <select
            data-testid="product-category-select"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="input-field"
            required
          >
            <option value="">카테고리 선택</option>
            {UI_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">가격 *</label>
          <div className="relative">
            <input
              data-testid="product-price-input"
              type="number"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="input-field pr-8"
              placeholder="0"
              min="0"
              required
            />
            <span className="absolute right-3 top-2.5 text-gray-500 text-sm">원</span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">동네</label>
          <input
            data-testid="product-region-input"
            type="text"
            value={form.region}
            onChange={(e) => setForm({ ...form, region: e.target.value })}
            className="input-field"
            placeholder="예: 마포구 합정동"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">가격 협의</label>
          <label
            data-testid="negotiable-toggle"
            className="flex items-center gap-3 cursor-pointer"
          >
            <div className={`relative w-12 h-6 rounded-full transition-colors ${form.negotiable ? 'bg-karrot' : 'bg-gray-200'}`}>
              <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.negotiable ? 'translate-x-6' : 'translate-x-0.5'}`} />
              <input
                type="checkbox"
                className="sr-only"
                checked={form.negotiable}
                onChange={(e) => setForm({ ...form, negotiable: e.target.checked })}
              />
            </div>
            <span className="text-sm text-gray-700">
              {form.negotiable ? '가격 협의 가능' : '가격 협의 불가'}
            </span>
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">자세한 설명 *</label>
          <textarea
            data-testid="product-description-textarea"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-field h-36 resize-none"
            placeholder="브랜드, 사이즈, 색상, 구성품 등 물건에 대한 자세한 내용을 입력해주세요."
            required
          />
        </div>

        {error && <p data-testid="error-message" className="text-red-500 text-sm">{error}</p>}

        <button
          data-testid="submit-button"
          type="submit"
          disabled={loading}
          className="btn-karrot w-full py-3"
        >
          {loading ? '등록 중...' : '완료'}
        </button>
      </form>
    </div>
  )
}
