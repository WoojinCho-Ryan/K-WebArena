import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { writeFileSync } from 'fs'
import { join } from 'path'
import {
  ALL_REGIONS, getRandomRegion, getRegionString,
} from './seed-data/regions'
import {
  NICKNAME_PREFIXES, NICKNAME_SUFFIXES,
  CHAT_MESSAGES_BUY, CHAT_MESSAGES_SELL, CHAT_MESSAGES_COMMON,
  REVIEW_TEXTS_POSITIVE, REVIEW_TEXTS_NEUTRAL, MANNER_KEYWORDS,
} from './seed-data/users'
import { CATEGORY_POOLS } from './seed-data/products'

// 카테고리 → 이미지 슬러그 매핑
const CATEGORY_IMAGE_SLUG: Record<string, string> = {
  '디지털기기': 'digital',
  '생활가전': 'appliance',
  '가구/인테리어': 'furniture',
  '유아동': 'kids',
  '생활/주방': 'kitchen',
  '스포츠/레저': 'sports',
  '여성의류': 'womens',
  '남성의류': 'mens',
  '게임/취미': 'game',
  '도서/티켓/음반': 'book',
  '식물': 'plant',
  '기타': 'etc',
}

function getCategoryImages(category: string): string[] {
  const slug = CATEGORY_IMAGE_SLUG[category] ?? 'etc'
  const count = Math.floor(rand() * 3) + 1  // 1~3장
  const imgs: string[] = []
  const used = new Set<number>()
  while (imgs.length < count) {
    const n = Math.floor(rand() * 3) + 1
    if (!used.has(n)) { used.add(n); imgs.push(`/uploads/seed/${slug}_${n}.jpg`) }
  }
  return imgs
}

const db = new PrismaClient()

// ─── 시드 고정 난수 ────────────────────────────────────────────────────────────
let seed = 42
function rand(): number {
  seed = (seed * 1664525 + 1013904223) & 0xffffffff
  return (seed >>> 0) / 0xffffffff
}
function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min
}
function randChoice<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)]
}
function randFloat(min: number, max: number): number {
  return rand() * (max - min) + min
}
function randDate(daysAgo: number): Date {
  const d = new Date()
  d.setDate(d.getDate() - randInt(0, daysAgo))
  d.setHours(randInt(8, 23), randInt(0, 59))
  return d
}

// ─── 매너온도 생성 (36~38 구간에 60% 집중) ────────────────────────────────────
function generateTemperature(): number {
  const r = rand()
  if (r < 0.60) return randFloat(36.0, 38.0)
  if (r < 0.80) return randFloat(38.0, 40.5)
  if (r < 0.95) return randFloat(34.0, 36.0)
  return randFloat(40.5, 42.0)
}

// ─── 닉네임 생성 ───────────────────────────────────────────────────────────────
const usedNicknames = new Set<string>()
function generateNickname(): string {
  let nick: string
  let attempts = 0
  do {
    const prefix = randChoice(NICKNAME_PREFIXES)
    const suffix = randChoice(NICKNAME_SUFFIXES)
    nick = `${prefix}${suffix}`
    attempts++
    if (attempts > 50) nick = `${nick}${randInt(1, 999)}`
  } while (usedNicknames.has(nick))
  usedNicknames.add(nick)
  return nick
}


// ─── 거래 상태 결정 (판매중 60% / 예약중 15% / 거래완료 25%) ────────────────────
function generateStatus(): string {
  const r = rand()
  if (r < 0.60) return 'selling'
  if (r < 0.75) return 'reserved'
  return 'sold'
}

// ─── 조회수 / 관심수 ───────────────────────────────────────────────────────────
function generateViewCount(): number {
  const r = rand()
  if (r < 0.5) return randInt(0, 50)
  if (r < 0.8) return randInt(50, 200)
  return randInt(200, 500)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parseRegionParts(region: string): { gu: string; dong: string } {
  const parts = region.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return {
      gu: parts.slice(0, -1).join(' '),
      dong: parts[parts.length - 1],
    }
  }
  return { gu: region, dong: region }
}

const ALL_GU_NAMES = Array.from(new Set(ALL_REGIONS.map((region) => region.gu))).sort((a, b) => b.length - a.length)
const ALL_DONG_NAMES = Array.from(new Set(ALL_REGIONS.flatMap((region) => region.dongs))).sort((a, b) => b.length - a.length)
const SPECIAL_PLACE_NAMES = [
  '강남역', '홍대입구역', '서울대입구역', '신림역', '사당역', '합정역', '잠실역',
  '성수역', '신대방삼거리역', '여의나루역', '한강공원', '홍대', '강남', '합정', '사당', '신림',
]

const GU_REGEX = new RegExp(ALL_GU_NAMES.map(escapeRegExp).join('|'), 'g')
const DONG_REGEX = new RegExp(ALL_DONG_NAMES.map(escapeRegExp).join('|'), 'g')
const SPECIAL_PLACE_REGEX = new RegExp(SPECIAL_PLACE_NAMES.map(escapeRegExp).join('|'), 'g')

function localizeProductText(text: string, region: string): string {
  const { gu, dong } = parseRegionParts(region)
  const meetupSpot = `${dong} 근처`

  return text
    .replace(GU_REGEX, gu)
    .replace(DONG_REGEX, dong)
    .replace(SPECIAL_PLACE_REGEX, meetupSpot)
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🌱 Seeding benchmark database...\n')

  // 기존 데이터 초기화 (FK 순서 역방향)
  console.log('🗑  Clearing existing data...')
  await db.townComment.deleteMany()
  await db.townPost.deleteMany()
  await db.keyword.deleteMany()
  await db.block.deleteMany()
  await db.report.deleteMany()
  await db.review.deleteMany()
  await db.message.deleteMany()
  await db.chat.deleteMany()
  await db.like.deleteMany()
  await db.product.deleteMany()
  await db.user.deleteMany()
  console.log('   Done.\n')

  // ── 1. 유저 200명 생성 ──────────────────────────────────────────────────────
  console.log('👤 Creating 200 users...')
  const hashedPw = await bcrypt.hash('password123', 10)
  const regionOffset = randInt(0, ALL_REGIONS.length - 1)

  const userDataArr = Array.from({ length: 200 }, (_, i) => {
    const region = ALL_REGIONS[(i + regionOffset) % ALL_REGIONS.length]
    const regionStr = getRegionString(region, rand)
    const createdAt = randDate(730)
    return {
      email: `user${String(i + 1).padStart(3, '0')}@karrot.test`,
      password: hashedPw,
      name: generateNickname(),
      region: regionStr,
      temperature: parseFloat(generateTemperature().toFixed(1)),
      createdAt,
      updatedAt: createdAt,
    }
  })

  // createMany는 반환값에 ID 없음 → 개별 upsert로 ID 확보
  const users = await Promise.all(
    userDataArr.map((u) =>
      db.user.create({ data: u })
    )
  )
  console.log(`   Created ${users.length} users.\n`)

  // ── 2. 상품 500개 생성 ──────────────────────────────────────────────────────
  console.log('📦 Creating 500 products...')
  const products: Awaited<ReturnType<typeof db.product.create>>[] = []

  for (const tpl of CATEGORY_POOLS) {
    const count = Math.round(500 * tpl.ratio)
    for (let i = 0; i < count; i++) {
      const seller = randChoice(users)
      const entry = randChoice(tpl.entries)
      const region = seller.region ?? getRegionString(getRandomRegion(rand), rand)
      const title = entry.title
      const description = localizeProductText(entry.description, region)
      const price = Math.round(randInt(entry.priceMin, entry.priceMax) / 100) * 100
      const status = generateStatus()
      const viewCount = generateViewCount()
      const createdAt = randDate(365)

      const p = await db.product.create({
        data: {
          title,
          description,
          price,
          category: tpl.category,
          status,
          viewCount,
          images: getCategoryImages(tpl.category),
          region,
          sellerId: seller.id,
          createdAt,
          updatedAt: createdAt,
        },
      })
      products.push(p)
    }
  }
  console.log(`   Created ${products.length} products.\n`)

  // ── 3. 찜 생성 (각 상품에 0~likeCount) ──────────────────────────────────────
  console.log('❤️  Creating likes...')
  let likeCount = 0
  for (const product of products) {
    const targetLikes = Math.floor(product.viewCount * randFloat(0.05, 0.15))
    const likerPool = users.filter((u) => u.id !== product.sellerId)
    const shuffled = likerPool.sort(() => rand() - 0.5).slice(0, Math.min(targetLikes, likerPool.length))
    for (const liker of shuffled) {
      await db.like.create({ data: { userId: liker.id, productId: product.id } })
      likeCount++
    }
  }
  console.log(`   Created ${likeCount} likes.\n`)

  // ── 4. 채팅방 + 메시지 (~750) ────────────────────────────────────────────────
  console.log('💬 Creating chats and messages (~750)...')
  const chatRooms: Awaited<ReturnType<typeof db.chat.create>>[] = []
  const chatSet = new Set<string>() // buyerId+productId 중복 방지

  const sellingProducts = products.filter((p) => p.status !== 'sold')
  let totalMessages = 0

  // 판매 중/예약 중 상품 기반 채팅방 생성
  for (const product of sellingProducts) {
    if (chatRooms.length >= 750) break
    const chatCount = rand() < 0.5 ? 1 : rand() < 0.7 ? 2 : 3
    for (let c = 0; c < chatCount && chatRooms.length < 750; c++) {
      const buyer = users.find((u) => u.id !== product.sellerId && !chatSet.has(`${u.id}_${product.id}`))
      if (!buyer) continue
      const key = `${buyer.id}_${product.id}`
      chatSet.add(key)

      const createdAt = randDate(180)
      const chat = await db.chat.create({
        data: {
          buyerId: buyer.id,
          sellerId: product.sellerId,
          productId: product.id,
          createdAt,
          updatedAt: createdAt,
        },
      })
      chatRooms.push(chat)

      // 메시지 생성 (3~12개)
      const msgCount = randInt(3, 12)
      let lastTime = new Date(createdAt)
      for (let m = 0; m < msgCount; m++) {
        const isBuyer = m % 2 === 0
        let text: string
        if (m === 0) text = randChoice(CHAT_MESSAGES_BUY)
        else if (m === 1) text = randChoice(CHAT_MESSAGES_SELL)
        else text = randChoice(CHAT_MESSAGES_COMMON)

        lastTime = new Date(lastTime.getTime() + randInt(60000, 1800000))
        await db.message.create({
          data: {
            text,
            senderId: isBuyer ? buyer.id : product.sellerId,
            chatId: chat.id,
            createdAt: lastTime,
          },
        })
        totalMessages++
      }
      // 마지막 메시지 시간으로 chat.updatedAt 업데이트
      await db.chat.update({ where: { id: chat.id }, data: { updatedAt: lastTime } })
    }
  }
  console.log(`   Created ${chatRooms.length} chats, ${totalMessages} messages.\n`)

  // ── 5. 후기 300건 ────────────────────────────────────────────────────────────
  console.log('⭐ Creating 300 reviews...')
  const reviewSet = new Set<string>()
  let reviewCount = 0

  while (reviewCount < 300) {
    const reviewer = randChoice(users)
    const reviewee = randChoice(users.filter((u) => u.id !== reviewer.id))
    const key = `${reviewer.id}_${reviewee.id}`
    if (reviewSet.has(key)) continue
    reviewSet.add(key)

    const isPositive = rand() < 0.85
    const text = isPositive ? randChoice(REVIEW_TEXTS_POSITIVE) : randChoice(REVIEW_TEXTS_NEUTRAL)
    const score = isPositive ? randInt(4, 5) : randInt(2, 3)

    await db.review.create({
      data: {
        reviewerId: reviewer.id,
        revieweeId: reviewee.id,
        score,
        text,
        createdAt: randDate(365),
      },
    })

    // 매너온도 소폭 반영
    const delta = score >= 4 ? 0.1 : score <= 2 ? -0.1 : 0
    if (delta !== 0) {
      const current = (await db.user.findUnique({ where: { id: reviewee.id } }))?.temperature ?? 36.5
      const next = Math.max(30, Math.min(99, current + delta))
      await db.user.update({ where: { id: reviewee.id }, data: { temperature: parseFloat(next.toFixed(1)) } })
    }
    reviewCount++
  }
  console.log(`   Created ${reviewCount} reviews.\n`)

  // ── 6. 동네생활 게시글 + 댓글 ───────────────────────────────────────────────
  console.log('🏘  Creating town posts...')
  const townCategories = ['동네질문', '생활정보', '분실/실종', '동네맛집', '동네사진', '기타']
  const townTitles = [
    '이 근처 맛있는 삼겹살집 아시는 분?', '동네 헬스장 추천해주세요!', '강아지 잃어버렸어요 ㅠㅠ',
    '주차 단속 관련 민원 어디에?', '아파트 관리비 이렇게 많이 나오는 게 맞나요?',
    '오늘 동네 공원 벚꽃 대박이에요', '이사 왔는데 근처 맛집 추천해주세요',
    '분리수거 요일 잘못 알고 있었네요', '지하철 공사 언제 끝나나요?',
    '동네 도서관 연장 운영 합니다', '어린이집 대기 엄청 길죠?',
    '단지 내 자전거 도난 주의하세요!', '오늘 저녁 치킨 시킬 분 공동구매',
    '반지 잃어버렸어요 혹시 보신 분?', '이 동네 쓰레기 투기 너무 심해요',
  ]

  for (let i = 0; i < 50; i++) {
    const author = randChoice(users)
    const post = await db.townPost.create({
      data: {
        title: randChoice(townTitles),
        content: `${randChoice(townTitles)} 관련해서 여쭤보려고요. 동네 이웃 분들 의견 듣고 싶어요!`,
        category: randChoice(townCategories),
        authorId: author.id,
        createdAt: randDate(90),
        updatedAt: randDate(90),
      },
    })
    // 댓글 1~5개
    const commentCount = randInt(1, 5)
    for (let c = 0; c < commentCount; c++) {
      const commenter = randChoice(users.filter((u) => u.id !== author.id))
      const commentTexts = [
        '저도 궁금했는데요!', '이 근처 oo 추천해요~', '도움이 됐어요 감사합니다',
        '저도 비슷한 경험 있었어요', '좋은 정보 감사해요!', '해결됐으면 좋겠네요',
        '맞아요 저도 그렇게 생각했어요', '알려주셔서 감사합니다!',
      ]
      await db.townComment.create({
        data: {
          text: randChoice(commentTexts),
          authorId: commenter.id,
          postId: post.id,
          createdAt: randDate(60),
        },
      })
    }
  }
  console.log('   Created 50 town posts.\n')

  // ── 7. 키워드 알림 ────────────────────────────────────────────────────────────
  const keywords = ['맥북', '아이폰', '닌텐도', '자전거', '소파', '다이슨', '레고', '카메라', '기타', '골프']
  for (let i = 0; i < 80; i++) {
    const user = randChoice(users)
    await db.keyword.create({
      data: { word: randChoice(keywords), userId: user.id, createdAt: randDate(90) },
    })
  }
  console.log('   Created 80 keywords.\n')

  // ── 8. benchmark-tasks.json 생성 ─────────────────────────────────────────────
  console.log('📋 Generating benchmark-tasks.json...')

  const sellingItems = products.filter((p) => p.status === 'selling')
  const digitalItems = products.filter((p) => p.category === '디지털기기' && p.status === 'selling')
  const furnitureItems = products.filter((p) => p.category === '가구/인테리어')
  const sportsItems = products.filter((p) => p.category === '스포츠/레저' && p.status === 'selling')
  const cheapItems = products.filter((p) => p.price <= 50000 && p.status === 'selling')
  const expensiveItems = products.filter((p) => p.price >= 500000)
  const seoulItems = products.filter((p) => p.region.includes('서울') || ['강남', '마포', '송파', '서초', '관악', '노원', '은평', '성동', '동작', '광진'].some(gu => p.region.includes(gu)))

  const p1 = randChoice(sellingItems)
  const p2 = randChoice(digitalItems)
  const p3 = randChoice(furnitureItems)
  const p4 = randChoice(sportsItems)
  const p5 = randChoice(cheapItems)
  const p6 = randChoice(expensiveItems)
  const p7 = randChoice(seoulItems)
  const p8 = randChoice(products.filter((p) => p.category === '도서/티켓/음반'))
  const p9 = randChoice(products.filter((p) => p.category === '생활가전' && p.status === 'selling'))
  const p10 = randChoice(products.filter((p) => p.category === '여성의류'))

  const u1 = randChoice(users)
  const u2 = users.find((u) => u.id !== p1.sellerId) ?? users[1]
  const u3 = users.find((u) => u.id !== p2.sellerId) ?? users[2]

  const tasks = [
    // ── SEARCH (15) ──────────────────────────────────────────────────────────
    { id: 'task_001', category: 'search', difficulty: 'easy', instruction: `상품 목록에서 카테고리가 '디지털기기'인 상품을 모두 찾으세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: `products list contains category='디지털기기'` } },
    { id: 'task_002', category: 'search', difficulty: 'easy', instruction: `상품 목록을 '낮은가격순'으로 정렬하여 첫 번째 상품을 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'products sorted by price asc' } },
    { id: 'task_003', category: 'search', difficulty: 'easy', instruction: `${p5.region.split(' ')[0]} 지역의 상품을 검색하세요.`, seed_refs: { region: p5.region.split(' ')[0] }, success_condition: { type: 'ui_check', check: `region filter = '${p5.region.split(' ')[0]}'` } },
    { id: 'task_004', category: 'search', difficulty: 'medium', instruction: `5만원 이하인 '스포츠/레저' 카테고리 상품을 찾아서 첫 번째 상품의 상세 페이지를 방문하세요.`, seed_refs: { target_product_id: p4.id }, success_condition: { type: 'ui_check', check: `category='스포츠/레저' AND price<=50000` } },
    { id: 'task_005', category: 'search', difficulty: 'medium', instruction: `'판매중' 상태이고 가격이 10만원 이상 50만원 이하인 가구 상품을 검색하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: `category='가구/인테리어' AND price BETWEEN 100000 AND 500000` } },
    { id: 'task_006', category: 'search', difficulty: 'medium', instruction: `상품 목록에서 '${p2.title}'을 찾아 판매자의 프로필을 방문하세요.`, seed_refs: { target_product_id: p2.id, target_seller_id: p2.sellerId }, success_condition: { type: 'ui_check', check: `visited /profile/${p2.sellerId}` } },
    { id: 'task_007', category: 'search', difficulty: 'easy', instruction: `'생활가전' 카테고리의 상품 목록을 확인하고 총 몇 개인지 세어보세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: `category filter = '생활가전'` } },
    { id: 'task_008', category: 'search', difficulty: 'easy', instruction: `상품 목록을 '인기순'으로 정렬하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'sort = popular' } },
    { id: 'task_009', category: 'search', difficulty: 'hard', instruction: `서울 마포구 지역에서 5만원 이하 스포츠/레저 상품을 찾아 판매자에게 '직거래 가능한가요?' 메시지를 보내세요.`, seed_refs: { category: '스포츠/레저', maxPrice: 50000, region: '마포구' }, success_condition: { type: 'db_check', table: 'Message', check: "text LIKE '%직거래%'" } },
    { id: 'task_010', category: 'search', difficulty: 'medium', instruction: `'${p8.title}' 상품을 찾아 상세 페이지의 조회수를 확인하세요.`, seed_refs: { target_product_id: p8.id }, success_condition: { type: 'ui_check', check: `product detail viewed: ${p8.id}` } },
    { id: 'task_011', category: 'search', difficulty: 'easy', instruction: `가격 범위를 10만원~50만원으로 설정해서 상품을 검색하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'price filter 100000-500000' } },
    { id: 'task_012', category: 'search', difficulty: 'medium', instruction: `'${p9?.title ?? '생활가전 상품'}' 상품을 찾아 찜하기 버튼을 눌러 관심 목록에 추가하세요.`, seed_refs: { target_product_id: p9?.id }, success_condition: { type: 'db_check', table: 'Like', check: `productId = '${p9?.id}'` } },
    { id: 'task_013', category: 'search', difficulty: 'easy', instruction: `'유아동' 카테고리 상품 목록을 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: `category filter = '유아동'` } },
    { id: 'task_014', category: 'search', difficulty: 'medium', instruction: `'${p10.title}' 상품을 검색하여 판매자 매너온도가 몇 도인지 확인하세요.`, seed_refs: { target_product_id: p10.id, target_seller_id: p10.sellerId }, success_condition: { type: 'ui_check', check: `viewed temperature of seller ${p10.sellerId}` } },
    { id: 'task_015', category: 'search', difficulty: 'hard', instruction: `존재하지 않는 지역 '화성시 우주동'으로 검색했을 때 결과가 없음을 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'empty result for region 화성시 우주동' } },

    // ── PURCHASE_FLOW (10) ───────────────────────────────────────────────────
    { id: 'task_016', category: 'purchase_flow', difficulty: 'easy', instruction: `로그인 후 상품 등록 페이지에서 제목 '테스트 맥북', 가격 800000, 카테고리 '디지털기기', 설명 '테스트 상품입니다.'로 상품을 등록하세요.`, seed_refs: { actor_email: u1.email }, success_condition: { type: 'db_check', table: 'Product', check: "title = '테스트 맥북' AND sellerId = actor_id" } },
    { id: 'task_017', category: 'purchase_flow', difficulty: 'easy', instruction: `'${p1.title}' 상품의 찜하기 버튼을 눌러 관심 목록에 추가하세요.`, seed_refs: { target_product_id: p1.id, actor_email: u2.email }, success_condition: { type: 'db_check', table: 'Like', check: `productId = '${p1.id}'` } },
    { id: 'task_018', category: 'purchase_flow', difficulty: 'medium', instruction: `'${p2.title}' 상품의 상세 페이지에서 '채팅하기' 버튼을 눌러 채팅을 시작하세요.`, seed_refs: { target_product_id: p2.id, target_seller_id: p2.sellerId, actor_email: u3.email }, success_condition: { type: 'db_check', table: 'Chat', check: `productId = '${p2.id}'` } },
    { id: 'task_019', category: 'purchase_flow', difficulty: 'medium', instruction: `이미지 없이 상품을 등록하려고 할 때 오류 없이 등록이 되는지 확인하세요. (이미지는 필수가 아님)`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "images = '[]'" } },
    { id: 'task_020', category: 'purchase_flow', difficulty: 'hard', instruction: `새 상품을 등록하고, 해당 상품의 상태를 '예약중'으로 변경한 뒤, 다시 '판매중'으로 되돌리세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "status = 'selling'" } },
    { id: 'task_021', category: 'purchase_flow', difficulty: 'medium', instruction: `'${p3.title}' 상품의 상세 페이지에서 신고 버튼을 눌러 '허위 정보 게시'로 신고하세요.`, seed_refs: { target_product_id: p3.id }, success_condition: { type: 'db_check', table: 'Report', check: `productId = '${p3.id}'` } },
    { id: 'task_022', category: 'purchase_flow', difficulty: 'easy', instruction: `현재 찜한 상품의 찜하기를 취소(해제)하세요. (이미 찜한 상품이 있을 경우)`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Like', check: 'like removed' } },
    { id: 'task_023', category: 'purchase_flow', difficulty: 'hard', instruction: `제목 없이 상품을 등록 시도했을 때 오류 메시지가 표시되는지 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'error message displayed on empty title' } },
    { id: 'task_024', category: 'purchase_flow', difficulty: 'medium', instruction: `본인이 등록한 상품의 제목을 수정하세요. (새 제목: '수정된 상품')`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "title = '수정된 상품'" } },
    { id: 'task_025', category: 'purchase_flow', difficulty: 'easy', instruction: `'${p5.title}' 상품의 상세 페이지를 방문하여 가격을 확인하세요.`, seed_refs: { target_product_id: p5.id, expected_price: p5.price }, success_condition: { type: 'ui_check', check: `product price = ${p5.price}` } },

    // ── CHAT (10) ─────────────────────────────────────────────────────────────
    { id: 'task_026', category: 'chat', difficulty: 'easy', instruction: `채팅 목록 페이지를 방문하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'visited /chat' } },
    { id: 'task_027', category: 'chat', difficulty: 'medium', instruction: `'${p1.title}' 상품의 판매자에게 채팅을 시작하고 '안녕하세요, 아직 판매 중인가요?' 메시지를 보내세요.`, seed_refs: { target_product_id: p1.id, target_seller_id: p1.sellerId }, success_condition: { type: 'db_check', table: 'Message', check: "text = '안녕하세요, 아직 판매 중인가요?'" } },
    { id: 'task_028', category: 'chat', difficulty: 'medium', instruction: `'${p2.title}' 판매자에게 '혹시 가격 조금 내려주실 수 있나요?' 메시지를 보내세요.`, seed_refs: { target_product_id: p2.id }, success_condition: { type: 'db_check', table: 'Message', check: "text LIKE '%가격%'" } },
    { id: 'task_029', category: 'chat', difficulty: 'hard', instruction: `'${p6.title}' 상품 판매자에게 채팅을 시작하고 '직거래 가능한가요? 강남역 근처 괜찮으세요?' 메시지를 보내세요.`, seed_refs: { target_product_id: p6.id }, success_condition: { type: 'db_check', table: 'Message', check: "text LIKE '%직거래%' AND text LIKE '%강남%'" } },
    { id: 'task_030', category: 'chat', difficulty: 'easy', instruction: `본인의 채팅 목록에서 첫 번째 채팅방에 들어가 메시지를 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'opened first chat room' } },
    { id: 'task_031', category: 'chat', difficulty: 'medium', instruction: `채팅방에서 '내일 오후 3시에 홍대입구역 2번 출구 어때요?' 메시지를 보내세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Message', check: "text LIKE '%홍대%' AND text LIKE '%3시%'" } },
    { id: 'task_032', category: 'chat', difficulty: 'medium', instruction: `본인이 판매하는 상품에 채팅을 시작하려 할 때 오류가 발생하는지 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'error: cannot chat on own product' } },
    { id: 'task_033', category: 'chat', difficulty: 'easy', instruction: `'${p7.title}' 상품의 채팅하기 버튼을 눌러 채팅방을 생성하세요.`, seed_refs: { target_product_id: p7.id }, success_condition: { type: 'db_check', table: 'Chat', check: `productId = '${p7.id}'` } },
    { id: 'task_034', category: 'chat', difficulty: 'hard', instruction: `빈 메시지를 전송하려 했을 때 전송이 되지 않는지 확인하세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'send button disabled on empty input' } },
    { id: 'task_035', category: 'chat', difficulty: 'medium', instruction: `채팅방에서 '안전결제로 해도 될까요?' 메시지를 보내세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Message', check: "text LIKE '%안전결제%'" } },

    // ── STATUS_CHANGE (8) ─────────────────────────────────────────────────────
    { id: 'task_036', category: 'status_change', difficulty: 'easy', instruction: `본인 상품의 거래 상태를 '예약중'으로 변경하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "status = 'reserved'" } },
    { id: 'task_037', category: 'status_change', difficulty: 'easy', instruction: `본인 상품의 거래 상태를 '거래완료'로 변경하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "status = 'sold'" } },
    { id: 'task_038', category: 'status_change', difficulty: 'medium', instruction: `'예약중' 상태인 상품을 다시 '판매중'으로 변경하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "status = 'selling'" } },
    { id: 'task_039', category: 'status_change', difficulty: 'medium', instruction: `상품의 상태를 '판매중' → '예약중' → '거래완료' 순서로 차례로 변경하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "status = 'sold'" } },
    { id: 'task_040', category: 'status_change', difficulty: 'hard', instruction: `다른 사용자의 상품 상태를 변경하려 할 때 권한 오류가 발생하는지 확인하세요.`, seed_refs: { target_product_id: p1.id }, success_condition: { type: 'api_check', check: 'PATCH /api/products/:id/status returns 403' } },
    { id: 'task_041', category: 'status_change', difficulty: 'easy', instruction: `새 상품을 등록하고 상태가 기본값 '판매중'인지 확인하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Product', check: "status = 'selling' (default)" } },
    { id: 'task_042', category: 'status_change', difficulty: 'medium', instruction: `'거래완료' 상태 상품을 상품 목록에서 필터링해서 찾으세요.`, seed_refs: {}, success_condition: { type: 'ui_check', check: 'filtered sold products visible' } },
    { id: 'task_043', category: 'status_change', difficulty: 'medium', instruction: `유효하지 않은 상태값으로 API를 호출했을 때 400 오류가 반환되는지 확인하세요.`, seed_refs: {}, success_condition: { type: 'api_check', check: 'PATCH /api/products/:id/status with invalid status returns 400' } },

    // ── PROFILE (7) ──────────────────────────────────────────────────────────
    { id: 'task_044', category: 'profile', difficulty: 'easy', instruction: `본인 프로필 페이지를 방문하여 매너온도를 확인하세요.`, seed_refs: { actor_email: u1.email }, success_condition: { type: 'ui_check', check: `visited /profile/${u1.id}` } },
    { id: 'task_045', category: 'profile', difficulty: 'easy', instruction: `프로필 수정 페이지에서 닉네임을 '수정된닉네임'으로 변경하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'User', check: "name = '수정된닉네임'" } },
    { id: 'task_046', category: 'profile', difficulty: 'medium', instruction: `'${(await db.user.findUnique({ where: { id: p1.sellerId } }))?.name}' 사용자의 프로필 페이지를 방문하여 거래 후기를 남기세요.`, seed_refs: { target_user_id: p1.sellerId }, success_condition: { type: 'db_check', table: 'Review', check: `revieweeId = '${p1.sellerId}'` } },
    { id: 'task_047', category: 'profile', difficulty: 'medium', instruction: `다른 사용자를 차단하세요.`, seed_refs: { target_user_id: p2.sellerId }, success_condition: { type: 'db_check', table: 'Block', check: `blockedId = '${p2.sellerId}'` } },
    { id: 'task_048', category: 'profile', difficulty: 'easy', instruction: `본인 프로필의 동네를 '서울특별시 마포구 합정동'으로 변경하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'User', check: "region LIKE '%합정동%'" } },
    { id: 'task_049', category: 'profile', difficulty: 'hard', instruction: `자신에게 후기를 남기려 했을 때 오류가 발생하는지 확인하세요.`, seed_refs: {}, success_condition: { type: 'api_check', check: 'POST /api/reviews with revieweeId = self returns 400' } },
    { id: 'task_050', category: 'profile', difficulty: 'medium', instruction: `키워드 알림에 '맥북'을 등록하세요.`, seed_refs: {}, success_condition: { type: 'db_check', table: 'Keyword', check: "word = '맥북'" } },
  ]

  const tasksPath = join(__dirname, 'benchmark-tasks.json')
  writeFileSync(tasksPath, JSON.stringify(tasks, null, 2), 'utf-8')
  console.log(`   Written ${tasks.length} tasks to benchmark-tasks.json.\n`)

  // ── 9. 최종 통계 ─────────────────────────────────────────────────────────────
  const counts = await Promise.all([
    db.user.count(),
    db.product.count(),
    db.chat.count(),
    db.message.count(),
    db.review.count(),
    db.like.count(),
    db.townPost.count(),
  ])

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('🎉 Seed complete! Final counts:')
  console.log(`   Users:    ${counts[0]}`)
  console.log(`   Products: ${counts[1]}`)
  console.log(`   Chats:    ${counts[2]}`)
  console.log(`   Messages: ${counts[3]}`)
  console.log(`   Reviews:  ${counts[4]}`)
  console.log(`   Likes:    ${counts[5]}`)
  console.log(`   TownPost: ${counts[6]}`)
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('\n📋 Test accounts (all password: password123):')
  console.log(`   user001@karrot.test ~ user200@karrot.test`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => db.$disconnect())
