'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

interface TownPost {
  id: string
  title: string
  content: string
  category: string
  likes: number
  createdAt: string
  author: { id: string; name: string; avatar: string | null; region: string | null }
  _count: { comments: number }
}

interface TownComment {
  id: string
  text: string
  createdAt: string
  parentId: string | null
  author: { id: string; name: string; avatar: string | null }
  replies: TownComment[]
}

function countComments(nodes: TownComment[]): number {
  return nodes.reduce((acc, node) => acc + 1 + countComments(node.replies), 0)
}

function insertComment(nodes: TownComment[], parentId: string | null, nextComment: TownComment): TownComment[] {
  if (!parentId) return [...nodes, nextComment]

  return nodes.map((node) => {
    if (node.id === parentId) {
      return { ...node, replies: [...node.replies, nextComment] }
    }
    if (node.replies.length === 0) return node
    return { ...node, replies: insertComment(node.replies, parentId, nextComment) }
  })
}

function avatarSize(depth: number): string {
  return depth === 0 ? 'w-8 h-8 text-sm' : 'w-7 h-7 text-xs'
}

export default function TownPostDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()

  const [post, setPost] = useState<TownPost | null>(null)
  const [comments, setComments] = useState<TownComment[]>([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replySending, setReplySending] = useState(false)
  const [liked, setLiked] = useState(false)
  const [likeSending, setLikeSending] = useState(false)

  const fetchData = useCallback(async () => {
    const [postRes, commentRes] = await Promise.all([
      fetch(`/api/town/${id}`),
      fetch(`/api/town/${id}/comments`),
    ])
    const [postData, commentData] = await Promise.all([postRes.json(), commentRes.json()])
    if (postData.success) setPost(postData.data)
    if (commentData.success) setComments(commentData.data)
    setLoading(false)
  }, [id])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  async function handleLike() {
    if (!session?.user || likeSending || !post) return
    setLikeSending(true)

    const res = await fetch(`/api/town/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: liked ? 'unlike' : 'like' }),
    })
    const data = await res.json()

    if (data.success) {
      setLiked((prev) => !prev)
      setPost((prev) => (prev ? { ...prev, likes: data.likes } : prev))
    }

    setLikeSending(false)
  }

  async function handleComment(event: React.FormEvent) {
    event.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)

    const res = await fetch(`/api/town/${id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    const data = await res.json()

    if (data.success) {
      setComments((prev) => insertComment(prev, null, data.data))
      setText('')
    }

    setSending(false)
  }

  async function handleReply(event: React.FormEvent) {
    event.preventDefault()
    if (!replyText.trim() || replySending || !replyTo) return
    setReplySending(true)

    const res = await fetch(`/api/town/${id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: replyText, parentId: replyTo.id }),
    })
    const data = await res.json()

    if (data.success) {
      setComments((prev) => insertComment(prev, replyTo.id, data.data))
      setReplyText('')
      setReplyTo(null)
    }

    setReplySending(false)
  }

  function renderComment(comment: TownComment, depth = 0): JSX.Element {
    return (
      <div key={comment.id}>
        <div data-testid={depth === 0 ? 'comment-item' : 'reply-item'} className="flex gap-3">
          <div
            className={`${avatarSize(depth)} rounded-full bg-karrot-bg flex items-center justify-center flex-shrink-0`}
          >
            🥕
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium">{comment.author.name}</p>
              <p className="text-xs text-gray-400">{new Date(comment.createdAt).toLocaleDateString('ko-KR')}</p>
            </div>
            <p className="text-sm text-gray-700 mt-0.5 whitespace-pre-wrap">{comment.text}</p>
            {session?.user && (
              <button
                data-testid="reply-button"
                onClick={() => {
                  if (replyTo?.id === comment.id) {
                    setReplyTo(null)
                  } else {
                    setReplyTo({ id: comment.id, name: comment.author.name })
                    setReplyText('')
                  }
                }}
                className="text-xs text-gray-400 hover:text-karrot mt-1 transition-colors"
              >
                답글
              </button>
            )}
          </div>
        </div>

        {replyTo?.id === comment.id && (
          <form onSubmit={handleReply} className="ml-11 mt-2 flex gap-2" data-testid="reply-form">
            <div className="flex-1 flex items-center gap-1 bg-gray-50 rounded-lg px-3 py-2 border border-gray-200">
              <span className="text-xs text-karrot font-medium flex-shrink-0">@{replyTo.name}</span>
              <input
                data-testid="reply-input"
                type="text"
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                placeholder="답글을 입력하세요"
                className="flex-1 bg-transparent text-sm outline-none"
                autoFocus
              />
            </div>
            <button
              data-testid="reply-submit-button"
              type="submit"
              disabled={!replyText.trim() || replySending}
              className="btn-karrot text-sm px-3 py-2"
            >
              등록
            </button>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-sm text-gray-400 hover:text-gray-600 px-2"
            >
              취소
            </button>
          </form>
        )}

        {comment.replies.length > 0 && (
          <div className="ml-11 mt-2 space-y-3" data-testid="reply-list">
            {comment.replies.map((reply) => renderComment(reply, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return <div className="flex justify-center py-20 text-gray-400">불러오는 중...</div>
  }

  if (!post) {
    return (
      <div className="flex flex-col items-center py-20 text-gray-400">
        <p>게시글을 찾을 수 없습니다.</p>
        <Link href="/town" className="text-karrot mt-2">목록으로</Link>
      </div>
    )
  }

  const totalComments = countComments(comments)

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-600 text-lg">{'<'}</button>
        <h1 className="font-bold flex-1 truncate">{post.title}</h1>
      </div>

      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-karrot-bg flex items-center justify-center flex-shrink-0 text-xl">🥕</div>
          <div>
            <Link href={`/profile/${post.author.id}`} className="font-medium hover:underline">{post.author.name}</Link>
            <p className="text-xs text-gray-500">
              {post.author.region ?? ''} | {new Date(post.createdAt).toLocaleDateString('ko-KR')}
            </p>
          </div>
          <span className="ml-auto text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{post.category}</span>
        </div>
        <p data-testid="post-content" className="text-gray-700 leading-relaxed whitespace-pre-wrap">{post.content}</p>

        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-100">
          <button
            data-testid="like-button"
            onClick={handleLike}
            disabled={!session?.user || likeSending}
            className={`flex items-center gap-1.5 text-sm transition-colors ${
              liked ? 'text-red-500' : 'text-gray-400 hover:text-red-400'
            } disabled:opacity-40`}
          >
            <span className="text-lg">{liked ? '❤️ 관심 취소' : '🤍 관심'}</span>
            <span data-testid="like-count">{post.likes}</span>
          </button>
          <span className="flex items-center gap-1.5 text-sm text-gray-400">
            <span>댓글</span>
            <span>{totalComments}</span>
          </span>
        </div>
      </div>

      <div className="p-4">
        <h3 className="font-bold mb-4">댓글 {totalComments}</h3>
        <div data-testid="comment-list" className="space-y-4 mb-4">
          {comments.map((comment) => renderComment(comment))}
        </div>

        {session?.user ? (
          <form onSubmit={handleComment} className="flex gap-2 sticky bottom-0 bg-white pt-2" data-testid="comment-form">
            <input
              data-testid="comment-input"
              type="text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="댓글을 입력하세요"
              className="input-field flex-1"
            />
            <button
              data-testid="comment-submit-button"
              type="submit"
              disabled={!text.trim() || sending}
              className="btn-karrot px-4"
            >
              등록
            </button>
          </form>
        ) : (
          <p className="text-sm text-gray-400 text-center py-4">
            <Link href="/login" className="text-karrot">로그인</Link>하고 댓글을 남겨보세요.
          </p>
        )}
      </div>
    </div>
  )
}
