'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { TOWN_CATEGORIES } from '@/lib/town-categories'

const CATEGORIES = ['동네질문', '생활정보', '분실/실종', '동네맛집', '동네사진', '기타']

export default function NewTownPostPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [form, setForm] = useState({ title: '', content: '', category: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!session) return (
    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
      <p>로그인이 필요합니다.</p>
    </div>
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title || !form.content || !form.category) {
      setError('모든 항목을 입력해주세요.')
      return
    }
    setLoading(true)
    const res = await fetch('/api/town', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    setLoading(false)
    if (!data.success) setError(data.error ?? '등록 실패')
    else router.push(`/town/${data.data.id}`)
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <h1 className="text-lg font-bold">동네생활 글쓰기</h1>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4" data-testid="town-post-form">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">카테고리 *</label>
          <select
            data-testid="town-category-select"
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
          <label className="block text-sm font-medium text-gray-700 mb-1">제목 *</label>
          <input
            data-testid="town-title-input"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input-field"
            placeholder="제목을 입력하세요"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">내용 *</label>
          <textarea
            data-testid="town-content-textarea"
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            className="input-field h-48 resize-none"
            placeholder="이웃들과 나누고 싶은 이야기를 작성해주세요."
            required
          />
        </div>
        {error && <p data-testid="error-message" className="text-red-500 text-sm">{error}</p>}
        <button data-testid="submit-button" type="submit" disabled={loading} className="btn-karrot w-full py-3">
          {loading ? '등록 중...' : '등록하기'}
        </button>
      </form>
    </div>
  )
}
const UI_CATEGORIES = TOWN_CATEGORIES
