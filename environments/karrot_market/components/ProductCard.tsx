import Link from 'next/link'
import Image from 'next/image'

interface ProductCardProps {
  id: string
  title: string
  price: number
  region: string
  status: string
  images: string[]
  likeCount: number
  chatCount?: number
  viewCount: number
  createdAt: string | Date
}

const STATUS_LABEL: Record<string, string> = {
  selling: '판매중',
  reserved: '예약중',
  sold: '거래완료',
}

export default function ProductCard({
  id, title, price, region, status, images, likeCount, chatCount, viewCount, createdAt,
}: ProductCardProps) {
  const thumb = images?.[0] ?? null
  const timeAgo = formatTimeAgo(new Date(createdAt))

  return (
    <Link href={`/products/${id}`} data-testid="product-card">
      <div className="flex gap-3 p-4 hover:bg-gray-50 transition-colors cursor-pointer">
        <div className="w-24 h-24 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
          {thumb ? (
            <Image src={thumb} alt={title} width={96} height={96} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400 text-3xl">📦</div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {status !== 'selling' && (
              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                status === 'reserved' ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'
              }`}>
                {STATUS_LABEL[status]}
              </span>
            )}
            <p className="font-medium text-gray-900 truncate">{title}</p>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">{region} · {timeAgo}</p>
          <p className="font-bold mt-1">{price.toLocaleString()}원</p>
          <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
            <span>👀 {viewCount}</span>
            {(chatCount ?? 0) > 0 && <span>💬 {chatCount}</span>}
            {likeCount > 0 && <span>❤️ {likeCount}</span>}
          </div>
        </div>
      </div>
    </Link>
  )
}

function formatTimeAgo(date: Date): string {
  const diff = Date.now() - date.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return '방금 전'
  if (mins < 60) return `${mins}분 전`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}일 전`
  return date.toLocaleDateString('ko-KR')
}
