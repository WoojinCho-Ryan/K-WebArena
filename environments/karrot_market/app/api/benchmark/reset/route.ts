import { NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import fs from 'fs'
import path from 'path'
import { createHash, randomUUID } from 'crypto'
import {
  CHAT_MESSAGES_BUY,
  CHAT_MESSAGES_SELL,
  CHAT_MESSAGES_COMMON,
  MANNER_KEYWORDS,
} from '@/prisma/seed-data/users'

const prisma = new PrismaClient()

const RESET_TOKEN = process.env.BENCHMARK_RESET_TOKEN ?? 'benchmark-reset-2024'
const BENCHMARK_USER_PASSWORD = 'password123'
const BENCHMARK_USER_COUNT = 20
const KEYWORD_COUNT = 80
const UNKNOWN_AUTHOR = 'Unknown User'
const BOT_AUTHOR = 'Town Bot'
const FALLBACK_AUTHOR = 'Town Neighbor'

interface RawComment {
  author?: string
  text?: string
  datetime?: string
  replies?: RawComment[]
}

interface RawPost {
  author?: string
  title?: string
  content?: string
  category?: string
  likes?: number | string
  datetime?: string
  comments?: RawComment[]
}

function normalizeText(value?: string | null): string {
  return String(value ?? '').replace(/\u0000/g, '').trim()
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parseDate(value?: string): Date {
  if (!value) return new Date()
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed
}

function isDeletedCommentText(text: string): boolean {
  return (
    /hidden|deleted|not exist/i.test(text) ||
    /\uC228\uAE40 \uCC98\uB9AC \uB418\uC5C8\uC5B4\uC694/.test(text) ||
    /\uC0AD\uC81C\uB418\uC5C8\uAC70\uB098 \uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uB313\uAE00\uC774\uC5D0\uC694/.test(text) ||
    text.length === 0
  )
}

function authorAliasKey(author: string, text: string): string {
  if (!author && isDeletedCommentText(text)) return UNKNOWN_AUTHOR
  if (author === UNKNOWN_AUTHOR) return author
  if (/^Town/i.test(author)) return BOT_AUTHOR
  if (/^\uB3D9\uB124\uC0DD\uD65C/i.test(author)) return BOT_AUTHOR
  return author
}

function benchmarkUserEmail(index: number): string {
  return `user${String(index).padStart(3, '0')}@karrot.test`
}

let randomSeed = 42

function resetRandomSeed() {
  randomSeed = 42
}

function rand(): number {
  randomSeed = (randomSeed * 1664525 + 1013904223) & 0xffffffff
  return (randomSeed >>> 0) / 0xffffffff
}

function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min
}

function randChoice<T>(items: T[]): T {
  return items[Math.floor(rand() * items.length)]
}

function randDate(daysAgo: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - randInt(0, daysAgo))
  date.setHours(randInt(8, 23), randInt(0, 59), randInt(0, 59), 0)
  return date
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rand() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}

async function ensureBenchmarkUsers(): Promise<string[]> {
  const passwordHash = await bcrypt.hash(BENCHMARK_USER_PASSWORD, 10)
  const emails: string[] = []

  for (let index = 1; index <= BENCHMARK_USER_COUNT; index += 1) {
    const email = benchmarkUserEmail(index)
    emails.push(email)

    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        password: passwordHash,
        name: `Benchmark User ${String(index).padStart(3, '0')}`,
        region: 'Seoul',
        temperature: 36.5,
      },
    })
  }

  return emails
}

async function reseedInteractions(excludedUserIds: Set<string>) {
  resetRandomSeed()

  const users = await prisma.user.findMany({
    where: { id: { notIn: Array.from(excludedUserIds) } },
    select: { id: true, temperature: true },
    orderBy: { id: 'asc' },
  })

  const products = await prisma.product.findMany({
    where: { sellerId: { notIn: Array.from(excludedUserIds) } },
    select: { id: true, sellerId: true, status: true, viewCount: true },
    orderBy: { id: 'asc' },
  })

  const userIds = users.map((user) => user.id)
  if (userIds.length === 0 || products.length === 0) {
    return { likes: 0, chats: 0, messages: 0, keywords: 0 }
  }

  let likes = 0
  for (const product of products) {
    const likerCandidates = userIds.filter((userId) => userId !== product.sellerId)
    if (likerCandidates.length === 0) continue

    const targetLikes = Math.min(
      likerCandidates.length,
      Math.max(1, Math.floor(product.viewCount * (0.05 + rand() * 0.1)))
    )

    const likers = shuffled(likerCandidates).slice(0, targetLikes)
    for (const likerId of likers) {
      await prisma.like.create({
        data: {
          userId: likerId,
          productId: product.id,
          createdAt: randDate(180),
        },
      })
      likes += 1
    }
  }

  let chats = 0
  let messages = 0
  const activeProducts = products.filter((product) => product.status !== 'sold')
  for (const product of activeProducts) {
    const buyerCandidates = shuffled(userIds.filter((userId) => userId !== product.sellerId))
    if (buyerCandidates.length === 0) continue

    const chatTarget = rand() < 0.5 ? 1 : rand() < 0.8 ? 2 : 3
    for (const buyerId of buyerCandidates.slice(0, Math.min(chatTarget, buyerCandidates.length))) {
      const createdAt = randDate(120)
      const chat = await prisma.chat.create({
        data: {
          buyerId,
          sellerId: product.sellerId,
          productId: product.id,
          createdAt,
          updatedAt: createdAt,
        },
      })
      chats += 1

      let lastTimestamp = new Date(createdAt)
      const messageTarget = randInt(3, 8)
      for (let index = 0; index < messageTarget; index += 1) {
        const senderId = index % 2 === 0 ? buyerId : product.sellerId
        const text =
          index === 0
            ? randChoice(CHAT_MESSAGES_BUY)
            : index === 1
              ? randChoice(CHAT_MESSAGES_SELL)
              : randChoice(CHAT_MESSAGES_COMMON)

        lastTimestamp = new Date(lastTimestamp.getTime() + randInt(60_000, 1_800_000))
        await prisma.message.create({
          data: {
            text,
            senderId,
            chatId: chat.id,
            createdAt: lastTimestamp,
          },
        })
        messages += 1
      }

      await prisma.chat.update({
        where: { id: chat.id },
        data: { updatedAt: lastTimestamp },
      })
    }
  }

  const keywordUsers = shuffled(userIds).slice(0, Math.min(KEYWORD_COUNT, userIds.length))
  for (const userId of keywordUsers) {
    await prisma.keyword.create({
      data: {
        word: randChoice(MANNER_KEYWORDS),
        userId,
        createdAt: randDate(90),
      },
    })
  }

  // 벤치마크 계정(user001)에게 '기존 판매자와의 채팅'을 부여한다.
  // 기본 재시딩은 벤치마크 유저를 제외하므로 user001은 채팅이 0개가 되어,
  // "채팅 → 상대 이름 클릭 → 상대 프로필의 판매 상품" 흐름을 확인할 수 없다.
  // 새 상품을 만들지 않고 기존 판매자와 연결만 하므로 상품 집계 태스크에는 영향이 없다.
  const benchBuyer = await prisma.user.findUnique({
    where: { email: 'user001@karrot.test' },
    select: { id: true },
  })
  if (benchBuyer) {
    const sellingBySeller = new Map<string, string[]>()
    for (const product of products) {
      if (product.status !== 'selling' || product.sellerId === benchBuyer.id) continue
      const arr = sellingBySeller.get(product.sellerId) ?? []
      arr.push(product.id)
      sellingBySeller.set(product.sellerId, arr)
    }
    const eligibleSellers = Array.from(sellingBySeller.entries())
      .filter(([, ids]) => ids.length >= 3)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(0, 8)
    for (const [sellerId, productIds] of eligibleSellers) {
      const createdAt = randDate(30)
      const chat = await prisma.chat.create({
        data: { buyerId: benchBuyer.id, sellerId, productId: productIds[0], createdAt, updatedAt: createdAt },
      })
      chats += 1
      const m1 = new Date(createdAt.getTime() + 60_000)
      await prisma.message.create({
        data: { text: '안녕하세요, 이 상품 아직 판매하나요?', senderId: benchBuyer.id, chatId: chat.id, createdAt: m1 },
      })
      const m2 = new Date(createdAt.getTime() + 300_000)
      await prisma.message.create({
        data: { text: '네, 판매 중입니다! 편하게 문의 주세요.', senderId: sellerId, chatId: chat.id, createdAt: m2 },
      })
      messages += 2
      await prisma.chat.update({ where: { id: chat.id }, data: { updatedAt: m2 } })
    }
  }

  return {
    likes,
    chats,
    messages,
    keywords: keywordUsers.length,
  }
}

async function reseedTownPosts(): Promise<{ posts: number; comments: number }> {
  const jsonPath = path.join(process.cwd(), 'data', 'daangn_community_posts.json')
  if (!fs.existsSync(jsonPath)) {
    console.warn('[reset] source JSON not found, skipping town reseed')
    return { posts: 0, comments: 0 }
  }

  const raw: RawPost[] = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'))
  const users = await prisma.user.findMany({ select: { id: true, name: true } })
  if (users.length === 0) return { posts: 0, comments: 0 }

  const userIds = users.map((user) => user.id)
  const sortedUserIds = [...userIds].sort()
  const sellerRows = await prisma.product.findMany({ select: { sellerId: true }, distinct: ['sellerId'] })
  const sortedSellerIds = Array.from(new Set(sellerRows.map((row) => row.sellerId))).sort()
  const userIdByName = new Map(users.map((user) => [user.name, user.id]))
  const canonicalNameByKey = new Map<string, string>()

  // 크롤링 원본에 author가 없는 게시글/댓글은 결정론적으로(리셋해도 항상 같은 결과가 나오게)
  // 시드 문자열 해시로 작성자를 배정한다. Math.random()을 쓰면 벤치마크 리셋마다
  // "이 글을 쓴 사람"이 매번 바뀌어 정답을 검증할 수 없게 된다.
  const hashIndex = (seed: string, mod: number) => {
    const hash = createHash('sha1').update(seed).digest('hex')
    return parseInt(hash.slice(0, 8), 16) % mod
  }
  const pickUser = (seed: string) => sortedUserIds[hashIndex(seed, sortedUserIds.length)]
  // 게시글 작성자는 실제 상품을 파는 판매자 풀에서만 배정한다. "이 글을 쓴 사람이 파는 상품"을
  // 묻는 벤치마크 태스크가 성립하려면 배정된 작성자가 실제로 상품을 갖고 있어야 하기 때문이다.
  const pickPostAuthor = (seed: string) =>
    sortedSellerIds.length > 0 ? sortedSellerIds[hashIndex(seed, sortedSellerIds.length)] : pickUser(seed)

  async function ensureNamedUser(name: string, seed: string): Promise<string> {
    if (!name) return pickUser(seed)

    const existingId = userIdByName.get(name)
    if (existingId) return existingId

    const hash = createHash('sha1').update(name).digest('hex').slice(0, 16)
    const created = await prisma.user.create({
      data: {
        email: `town-seed-${hash}@karrot.seed`,
        password: 'benchmark-seed',
        name,
        region: '동네',
      },
      select: { id: true, name: true },
    })

    userIds.push(created.id)
    userIdByName.set(created.name, created.id)
    return created.id
  }

  function canonicalAuthorName(author?: string, text?: string): string {
    const normalizedText = normalizeText(text)
    const fallback = isDeletedCommentText(normalizedText) ? UNKNOWN_AUTHOR : FALLBACK_AUTHOR
    const rawName = normalizeText(author) || fallback
    const key = authorAliasKey(rawName, normalizedText)

    if (!canonicalNameByKey.has(key)) {
      canonicalNameByKey.set(key, rawName)
    }

    return canonicalNameByKey.get(key) ?? rawName
  }

  function findMentionedAuthor(text: string, knownNames: Map<string, string>): string | null {
    const names = Array.from(knownNames.keys()).sort((a, b) => b.length - a.length)
    for (const name of names) {
      if (!name) continue
      const pattern = new RegExp(`(^|\\s|@|\\()${escapeRegExp(name)}(?:[a-z]+)?`, 'i')
      if (pattern.test(text)) {
        return name
      }
    }
    return null
  }

  type PostRow = {
    id: string
    title: string
    content: string
    category: string
    likes: number
    createdAt: Date
    updatedAt: Date
    authorId: string
  }

  type CommentRow = {
    id: string
    text: string
    createdAt: Date
    authorId: string
    postId: string
    parentId: string | null
  }

  const postRows: PostRow[] = []
  const commentRows: CommentRow[] = []

  for (const post of raw) {
    const postId = randomUUID()
    const createdAt = parseDate(post.datetime)
    const postSeed = `post:${post.title ?? ''}|${post.datetime ?? ''}`
    const postAuthorId = post.author
      ? await ensureNamedUser(canonicalAuthorName(post.author), postSeed)
      : pickPostAuthor(postSeed)

    postRows.push({
      id: postId,
      title: normalizeText(post.title).slice(0, 191) || '(no title)',
      content: normalizeText(post.content) || '(no content)',
      category: normalizeText(post.category).slice(0, 50) || 'general',
      likes: Math.max(0, parseInt(String(post.likes ?? 0), 10) || 0),
      createdAt,
      updatedAt: createdAt,
      authorId: postAuthorId,
    })

    const knownAuthors = new Map<string, string>()
    const lastCommentIdByAuthor = new Map<string, string>()

    const pushComment = async (comment: RawComment, explicitParentId: string | null = null) => {
      const text = normalizeText(comment.text)
      if (!text) return

      const authorName = canonicalAuthorName(comment.author, text)
      const authorId = await ensureNamedUser(authorName, `comment:${postId}|${text}`)
      const mentionedAuthor = explicitParentId ? null : findMentionedAuthor(text, knownAuthors)
      const parentId =
        explicitParentId ??
        (mentionedAuthor && mentionedAuthor !== authorName ? lastCommentIdByAuthor.get(mentionedAuthor) ?? null : null)

      const id = randomUUID()
      commentRows.push({
        id,
        text,
        createdAt: parseDate(comment.datetime),
        authorId,
        postId,
        parentId,
      })

      knownAuthors.set(authorName, authorId)
      lastCommentIdByAuthor.set(authorName, id)

      for (const reply of comment.replies ?? []) {
        await pushComment(reply, id)
      }
    }

    for (const comment of post.comments ?? []) {
      await pushComment(comment)
    }
  }

  await prisma.townPost.createMany({ data: postRows, skipDuplicates: true })
  await prisma.townComment.createMany({ data: commentRows, skipDuplicates: true })

  return { posts: postRows.length, comments: commentRows.length }
}

export async function POST(req: Request) {
  const token = req.headers.get('x-benchmark-token') ?? new URL(req.url).searchParams.get('token')
  if (token !== RESET_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const benchmarkEmails = await ensureBenchmarkUsers()
    const benchmarkUsers = await prisma.user.findMany({
      where: { email: { in: benchmarkEmails } },
      select: { id: true },
    })
    const benchmarkUserIds = benchmarkUsers.map((user) => user.id)
    const benchmarkUserIdSet = new Set(benchmarkUserIds)

    await prisma.$transaction([
      prisma.message.deleteMany(),
      prisma.chat.deleteMany(),
      prisma.review.deleteMany(),
      prisma.report.deleteMany(),
      prisma.block.deleteMany(),
      prisma.keyword.deleteMany(),
      prisma.like.deleteMany(),
      prisma.townComment.deleteMany(),
      prisma.townPost.deleteMany(),
      prisma.product.deleteMany({
        where: benchmarkUserIds.length > 0 ? { sellerId: { in: benchmarkUserIds } } : { id: '__never__' },
      }),
    ])

    const { posts, comments } = await reseedTownPosts()
    const interactionCounts = await reseedInteractions(benchmarkUserIdSet)

    return NextResponse.json({
      ok: true,
      message: `Reset complete: restored ${posts} posts, ${comments} comments, ${interactionCounts.likes} likes, ${interactionCounts.chats} chats, and ${interactionCounts.messages} messages.`,
      counts: {
        posts,
        comments,
        likes: interactionCounts.likes,
        chats: interactionCounts.chats,
        messages: interactionCounts.messages,
        keywords: interactionCounts.keywords,
      },
    })
  } catch (error) {
    console.error('[benchmark/reset] error:', error)
    return NextResponse.json({ error: String(error) }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}
