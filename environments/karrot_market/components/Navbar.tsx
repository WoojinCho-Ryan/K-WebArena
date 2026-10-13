'use client'

import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'

export default function Navbar() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const router = useRouter()
  const [showSearch, setShowSearch] = useState(false)
  const [query, setQuery] = useState('')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    router.push(`/products?search=${encodeURIComponent(q)}`)
    setShowSearch(false)
    setQuery('')
  }

  return (
    <header
      className="bg-white border-b border-gray-200 sticky top-0 z-50"
      data-testid={session?.user ? 'navbar-authenticated' : 'navbar-unauthenticated'}
    >
      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/products" className="flex items-center gap-2 flex-shrink-0" data-testid="navbar-home-link">
          <span className="text-2xl">🥕</span>
          <span className="font-bold text-karrot text-lg">당근</span>
        </Link>

        {showSearch ? (
          <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2 mx-3">
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="찾고 싶은 물건을 검색해보세요"
              className="input-field flex-1 text-sm py-1.5"
              data-testid="navbar-search-input"
            />
            <button type="submit" className="btn-karrot text-sm py-1.5 px-3" data-testid="navbar-search-submit">
              검색
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSearch(false)
                setQuery('')
              }}
              className="text-sm text-gray-500 hover:text-gray-700 px-2"
              data-testid="navbar-search-close"
            >
              취소
            </button>
          </form>
        ) : (
          <nav className="flex items-center gap-1" data-testid="navbar-nav">
            <button
              onClick={() => setShowSearch(true)}
              className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
              aria-label="검색"
              data-testid="navbar-search-icon"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
              </svg>
            </button>
            <Link
              href="/products"
              data-testid="navbar-products-link"
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                pathname === '/products' ? 'text-karrot bg-karrot-bg' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              중고거래
            </Link>
            <Link
              href="/town"
              data-testid="navbar-town-link"
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith('/town') ? 'text-karrot bg-karrot-bg' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              동네생활
            </Link>
            <Link
              href="/chat"
              data-testid="navbar-chat-link"
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                pathname.startsWith('/chat') ? 'text-karrot bg-karrot-bg' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              채팅
            </Link>
            {session?.user ? (
              <div className="flex items-center gap-1" data-testid="navbar-user-menu">
                <Link
                  href={`/profile/${(session.user as { id?: string }).id ?? ''}`}
                  data-testid="navbar-profile-link"
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  나의 당근
                </Link>
                <span className="sr-only" data-testid="navbar-session-email">
                  {session.user.email ?? ''}
                </span>
                <button
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  data-testid="navbar-logout-button"
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <Link href="/login" data-testid="navbar-login-link" className="btn-karrot text-sm py-1.5 px-3">
                로그인
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}
