'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '', region: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    setLoading(false)

    if (!data.success) {
      setError(data.error ?? '회원가입에 실패했습니다.')
    } else {
      router.push('/login')
    }
  }

  function onChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="card w-full max-w-sm p-8">
        <div className="text-center mb-8">
          <span className="text-5xl">🥕</span>
          <h1 className="text-2xl font-bold text-karrot mt-2">회원가입</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" data-testid="register-form">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">닉네임</label>
            <input
              data-testid="name-input"
              type="text"
              value={form.name}
              onChange={(e) => onChange('name', e.target.value)}
              className="input-field"
              placeholder="당근이"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
            <input
              data-testid="email-input"
              type="email"
              value={form.email}
              onChange={(e) => onChange('email', e.target.value)}
              className="input-field"
              placeholder="example@email.com"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호</label>
            <input
              data-testid="password-input"
              type="password"
              value={form.password}
              onChange={(e) => onChange('password', e.target.value)}
              className="input-field"
              placeholder="6자 이상 입력하세요"
              minLength={6}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">동네</label>
            <input
              data-testid="region-input"
              type="text"
              value={form.region}
              onChange={(e) => onChange('region', e.target.value)}
              className="input-field"
              placeholder="예: 마포구 합정동"
            />
          </div>

          {error && (
            <p data-testid="error-message" className="text-red-500 text-sm">{error}</p>
          )}

          <button
            data-testid="register-button"
            type="submit"
            disabled={loading}
            className="btn-karrot w-full"
          >
            {loading ? '가입 중...' : '회원가입'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          이미 계정이 있으신가요?{' '}
          <Link href="/login" className="text-karrot font-medium hover:underline">
            로그인
          </Link>
        </p>
      </div>
    </div>
  )
}
