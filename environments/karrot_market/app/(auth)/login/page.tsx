'use client'

import { useEffect, useRef, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)
  const lastNonEmptyEmailRef = useRef('')

  useEffect(() => {
    setReady(true)
  }, [])

  function handleEmailChange(value: string) {
    setEmail(value)
    if (value.trim()) {
      lastNonEmptyEmailRef.current = value
    }
  }

  function handlePasswordChange(value: string) {
    setPassword(value)
    if (!email && lastNonEmptyEmailRef.current) {
      setEmail(lastNonEmptyEmailRef.current)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const res = await signIn('credentials', {
      email,
      password,
      redirect: false,
    })

    setLoading(false)

    if (res?.error) {
      setError('이메일 또는 비밀번호가 올바르지 않습니다.')
    } else {
      router.push('/products')
      router.refresh()
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4" data-testid="login-page">
      <div className="card w-full max-w-sm p-8">
        <div className="text-center mb-8">
          <span className="text-5xl">🥕</span>
          <h1 className="text-2xl font-bold text-karrot mt-2">당근마켓</h1>
          <p className="text-gray-500 text-sm mt-1">가깝고 따뜻한 동네 거래</p>
        </div>

        {!ready ? (
          <div className="space-y-4" data-testid="login-pending">
            <div className="h-10 rounded-lg bg-gray-100 animate-pulse" />
            <div className="h-10 rounded-lg bg-gray-100 animate-pulse" />
            <div className="h-10 rounded-lg bg-gray-100 animate-pulse" />
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4" data-testid="login-form">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-1">
              이메일
            </label>
            <input
              id="login-email"
              name="email"
              data-testid="email-input"
              type="email"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              className="input-field"
              placeholder="example@email.com"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-gray-700 mb-1">
              비밀번호
            </label>
            <input
              id="login-password"
              name="password"
              data-testid="password-input"
              type="password"
              value={password}
              onChange={(e) => handlePasswordChange(e.target.value)}
              className="input-field"
              placeholder="비밀번호를 입력하세요"
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p data-testid="error-message" className="text-red-500 text-sm">
              {error}
            </p>
          )}

          <button
            data-testid="login-button"
            type="submit"
            disabled={loading}
            className="btn-karrot w-full"
          >
            {loading ? '로그인 중...' : '로그인'}
          </button>
        </form>
        )}

        <p className="text-center text-sm text-gray-500 mt-6">
          계정이 없으신가요?{' '}
          <Link href="/register" className="text-karrot font-medium hover:underline">
            회원가입
          </Link>
        </p>
      </div>
    </div>
  )
}
