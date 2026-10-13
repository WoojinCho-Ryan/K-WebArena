'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

export default function EditProfilePage() {
  const router = useRouter()
  const { data: session, update } = useSession()
  const [form, setForm] = useState({ name: '', region: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const userId = (session?.user as { id?: string })?.id

  useEffect(() => {
    if (!userId) return
    fetch(`/api/users/${userId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setForm({ name: d.data.name, region: d.data.region ?? '' })
      })
  }, [userId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setLoading(true)
    setError('')
    const res = await fetch(`/api/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    setLoading(false)
    if (!data.success) setError(data.error ?? '수정 실패')
    else {
      await update()
      router.push(`/profile/${userId}`)
    }
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600">←</button>
        <h1 className="text-lg font-bold">프로필 수정</h1>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4" data-testid="edit-profile-form">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">닉네임</label>
          <input
            data-testid="name-input"
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input-field"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">동네</label>
          <input
            data-testid="region-input"
            type="text"
            value={form.region}
            onChange={(e) => setForm({ ...form, region: e.target.value })}
            className="input-field"
            placeholder="예: 마포구 합정동"
          />
        </div>
        {error && <p data-testid="error-message" className="text-red-500 text-sm">{error}</p>}
        <button data-testid="submit-button" type="submit" disabled={loading} className="btn-karrot w-full py-3">
          {loading ? '저장 중...' : '저장'}
        </button>
      </form>
    </div>
  )
}
