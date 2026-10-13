'use client'

import { useState, useEffect, useCallback, useRef, Suspense } from 'react'
import ProductCard from '@/components/ProductCard'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { PRODUCT_CATEGORIES_WITH_ALL } from '@/lib/product-categories'

const CATEGORIES = ['전체', '디지털기기', '가구/인테리어', '의류', '도서', '스포츠/레저', '식물', '기타']
const SORT_OPTIONS = [
  { value: 'latest', label: '최신순' },
  { value: 'price_asc', label: '낮은가격순' },
  { value: 'price_desc', label: '높은가격순' },
  { value: 'popular', label: '인기순' },
]
const RANGE_LABELS = ['내 동네', '가까운 동네', '조금 먼 동네', '먼 동네']
const POPULAR_REGIONS = [
  '마포구', '강남구', '서초구', '송파구', '강서구', '성동구', '용산구',
  '종로구', '중구', '동작구', '관악구', '노원구', '은평구',
]

interface Product {
  id: string
  title: string
  price: number
  region: string
  status: string
  images: string[]
  likeCount: number
  chatCount: number
  viewCount: number
  createdAt: string
}

const UI_CATEGORIES = PRODUCT_CATEGORIES_WITH_ALL

function RegionModal({ region, onClose, onApply }: {
  region: string
  onClose: () => void
  onApply: (region: string, range: number) => void
}) {
  const [input, setInput] = useState(region)
  const [range, setRange] = useState(1)

  return (
    <div
      data-testid="region-modal"
      className="fixed inset-0 bg-black/50 z-50 flex items-end"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl mx-auto rounded-t-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">동네 설정</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">동네 검색</label>
          <input
            data-testid="region-search-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="동네 이름 입력 (예: 마포구)"
            className="input-field"
          />
          <div className="flex gap-2 mt-2 flex-wrap">
            {POPULAR_REGIONS.map((r) => (
              <button
                key={r}
                onClick={() => setInput(r)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  input === r ? 'bg-karrot text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-gray-700">동네 범위</label>
            <span
              data-testid="range-label"
              className="text-sm font-bold text-karrot"
            >
              {RANGE_LABELS[range - 1]}
            </span>
          </div>
          <input
            data-testid="region-range-slider"
            type="range"
            min={1}
            max={4}
            step={1}
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            className="w-full accent-karrot"
          />
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            {RANGE_LABELS.map((l) => <span key={l}>{l}</span>)}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => { onApply('', 1); onClose() }}
            className="btn-outline flex-1"
          >
            초기화
          </button>
          <button
            data-testid="region-apply-button"
            onClick={() => { onApply(input, range); onClose() }}
            className="btn-karrot flex-1"
          >
            적용
          </button>
        </div>
      </div>
    </div>
  )
}

function ProductsPage() {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('latest')
  const [region, setRegion] = useState('')
  const [regionRange, setRegionRange] = useState(1)
  const [showRegionModal, setShowRegionModal] = useState(false)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [searchInput, setSearchInput] = useState(initialSearch)
  const [search, setSearch] = useState(initialSearch)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setSearch(value), 400)
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setSearch(searchInput)
  }

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (category) params.set('category', category)
    if (sort) params.set('sort', sort)
    if (region) params.set('region', region)
    if (minPrice) params.set('minPrice', minPrice)
    if (maxPrice) params.set('maxPrice', maxPrice)
    if (search) params.set('search', search)

    const res = await fetch(`/api/products?${params}`)
    const data = await res.json()
    if (data.success) setProducts(data.data)
    setLoading(false)
  }, [category, sort, region, minPrice, maxPrice, search])

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchProducts()
    }, 400)
    return () => clearTimeout(handler)
  }, [fetchProducts])

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-3 border-b border-gray-100 sticky top-14 bg-white z-40">
        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="flex gap-2 mb-3">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="상품명으로 검색"
            className="input-field flex-1 text-sm py-2"
            data-testid="product-search-input"
          />
          <button
            type="submit"
            className="btn-karrot text-sm py-2 px-4"
            data-testid="product-search-btn"
          >
            검색
          </button>
          {search && (
            <button
              type="button"
              onClick={() => { setSearchInput(''); setSearch('') }}
              className="text-sm text-gray-500 hover:text-red-500 border border-gray-300 rounded-lg px-3"
              data-testid="clear-search-btn"
            >
              초기화
            </button>
          )}
        </form>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide" data-testid="category-filter">
          {UI_CATEGORIES.map((cat) => (
            <button
              key={cat}
              data-testid={`category-${cat}`}
              onClick={() => setCategory(cat === '전체' ? '' : cat)}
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

        <div className="flex gap-2 mt-2">
          {/* 지역 설정 버튼 */}
          <button
            data-testid="region-modal-trigger"
            onClick={() => setShowRegionModal(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors flex-shrink-0 ${
              region ? 'border-karrot text-karrot bg-karrot-bg' : 'border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            📍 {region || '동네 설정'}
            {region && regionRange > 1 && (
              <span className="text-xs text-gray-400">({RANGE_LABELS[regionRange - 1]})</span>
            )}
          </button>
          <input
            data-testid="min-price-filter"
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="최저가"
            className="input-field w-24 text-sm py-1.5"
          />
          <input
            data-testid="max-price-filter"
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="최고가"
            className="input-field w-24 text-sm py-1.5"
          />
          <select
            data-testid="sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="input-field w-28 text-sm py-1.5"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div data-testid="product-list" className="divide-y divide-gray-100">
        {loading ? (
          <div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-gray-400">
            <span className="text-5xl mb-3">🥕</span>
            <p>상품이 없습니다.</p>
          </div>
        ) : (
          products.map((p) => <ProductCard key={p.id} {...p} />)
        )}
      </div>

      {session && (
        <Link
          href="/products/new"
          data-testid="new-product-button"
          className="fixed bottom-6 right-4 bg-karrot text-white rounded-full w-14 h-14 flex items-center justify-center text-3xl shadow-lg hover:bg-karrot-dark transition-colors"
        >
          +
        </Link>
      )}

      {showRegionModal && (
        <RegionModal
          region={region}
          onClose={() => setShowRegionModal(false)}
          onApply={(r, range) => {
            setRegion(r)
            setRegionRange(range)
          }}
        />
      )}
    </div>
  )
}

export default function ProductsPageWithSuspense() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>}>
      <ProductsPage />
    </Suspense>
  )
}
