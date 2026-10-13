'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { TOWN_CATEGORIES_WITH_ALL } from '@/lib/town-categories'

const LIMIT = 20
const UI_CATEGORIES = TOWN_CATEGORIES_WITH_ALL

interface TownPost {
  id: string
  title: string
  content: string
  category: string
  likes: number
  createdAt: string
  author: { id: string; name: string; region: string | null }
  _count: { comments: number }
}

function TownPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const initialSearch = searchParams.get('search') ?? ''
  const initialCategory = searchParams.get('category') ?? ''
  const initialPage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  const [posts, setPosts] = useState<TownPost[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState(initialCategory)
  const [page, setPage] = useState(initialPage)
  const [total, setTotal] = useState(0)
  const [searchInput, setSearchInput] = useState(initialSearch)
  const [search, setSearch] = useState(initialSearch)

  const totalPages = Math.ceil(total / LIMIT)

  const syncQuery = useCallback((nextCategory: string, nextPage: number, nextSearch: string) => {
    const params = new URLSearchParams()
    if (nextCategory) params.set('category', nextCategory)
    if (nextPage > 1) params.set('page', String(nextPage))
    if (nextSearch) params.set('search', nextSearch)

    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [pathname, router])

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (category) params.set('category', category)
    if (search) params.set('search', search)
    params.set('page', String(page))
    params.set('limit', String(LIMIT))

    const res = await fetch(`/api/town?${params}`)
    const data = await res.json()
    if (data.success) {
      setPosts(data.data)
      setTotal(data.total ?? 0)
    }
    setLoading(false)
  }, [category, page, search])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  useEffect(() => {
    syncQuery(category, page, search)
  }, [category, page, search, syncQuery])

  const handleCategory = (nextCategory: string) => {
    setCategory(nextCategory === '전체' ? '' : nextCategory)
    setPage(1)
  }

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  const handleClearSearch = () => {
    setSearchInput('')
    setSearch('')
    setPage(1)
  }

  const getPageNumbers = () => {
    const delta = 2
    const range: number[] = []
    for (let i = Math.max(1, page - delta); i <= Math.min(totalPages, page + delta); i += 1) {
      range.push(i)
    }
    return range
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100">
        <h1 className="text-lg font-bold">동네생활</h1>
        <p className="text-xs text-gray-400 mt-0.5">
          {search ? `"${search}" 검색 결과 ${total.toLocaleString()}개` : `총 ${total.toLocaleString()}개의 게시글`}
        </p>
      </div>

      <div className="px-4 py-3 border-b border-gray-100">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="동네생활 검색"
            className="input-field flex-1 text-sm py-2"
            data-testid="town-search-input"
          />
          <button
            type="submit"
            className="btn-karrot text-sm py-2 px-4"
            data-testid="town-search-submit"
          >
            검색
          </button>
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="text-sm text-gray-500 hover:text-red-500 border border-gray-300 rounded-lg px-3"
              data-testid="town-search-clear"
            >
              초기화
            </button>
          )}
        </form>
      </div>

      <div className="px-4 py-2 border-b border-gray-100 overflow-x-auto">
        <div className="flex gap-2" data-testid="town-category-filter">
          {UI_CATEGORIES.map((cat) => (
            <button
              key={cat}
              data-testid={`town-category-${cat}`}
              onClick={() => handleCategory(cat)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                (cat === '전체' && !category) || category === cat
                  ? 'bg-karrot text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div data-testid="town-post-list" className="divide-y divide-gray-100">
        {loading ? (
          <div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-gray-400">
            <span className="text-5xl mb-3">🔎</span>
            <p>{search ? '검색 결과가 없습니다.' : '게시글이 없습니다.'}</p>
          </div>
        ) : (
          posts.map((post) => (
            <Link key={post.id} href={`/town/${post.id}`} data-testid="town-post-card">
              <div className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{post.category}</span>
                </div>
                <p className="font-medium">{post.title}</p>
                <p className="text-sm text-gray-500 mt-1 line-clamp-2">{post.content}</p>
                <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                  <span>{post.author.name}</span>
                  <span>{post.author.region ?? ''}</span>
                  {post.likes > 0 && <span>관심 {post.likes}</span>}
                  <span>댓글 {post._count.comments}</span>
                  <span>{new Date(post.createdAt).toLocaleDateString('ko-KR')}</span>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-1 py-6" data-testid="town-pagination">
          <button
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={page === 1}
            data-testid="town-page-prev"
            className="px-3 py-1.5 rounded-lg text-sm text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            이전
          </button>

          {getPageNumbers()[0] > 1 && (
            <>
              <button
                onClick={() => setPage(1)}
                data-testid="town-page-1"
                className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100"
              >
                1
              </button>
              {getPageNumbers()[0] > 2 && <span className="text-gray-400 text-sm">...</span>}
            </>
          )}

          {getPageNumbers().map((n) => (
            <button
              key={n}
              onClick={() => setPage(n)}
              data-testid={`town-page-${n}`}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                n === page ? 'bg-karrot text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {n}
            </button>
          ))}

          {getPageNumbers()[getPageNumbers().length - 1] < totalPages && (
            <>
              {getPageNumbers()[getPageNumbers().length - 1] < totalPages - 1 && (
                <span className="text-gray-400 text-sm">...</span>
              )}
              <button
                onClick={() => setPage(totalPages)}
                data-testid={`town-page-${totalPages}`}
                className="px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100"
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={page === totalPages}
            data-testid="town-page-next"
            className="px-3 py-1.5 rounded-lg text-sm text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            다음
          </button>
        </div>
      )}

      {session?.user && (
        <Link
          href="/town/new"
          data-testid="new-town-post-button"
          className="fixed bottom-6 right-4 bg-karrot text-white rounded-full w-14 h-14 flex items-center justify-center text-3xl shadow-lg hover:bg-karrot-dark transition-colors"
        >
          +
        </Link>
      )}
    </div>
  )
}

export default function TownPageWithSuspense() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>}>
      <TownPage />
    </Suspense>
  )
}
