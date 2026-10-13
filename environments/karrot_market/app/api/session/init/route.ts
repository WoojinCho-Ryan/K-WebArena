import { NextRequest, NextResponse } from 'next/server'
import { encode } from 'next-auth/jwt'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { SESSION_COOKIE_NAME, USE_SECURE_COOKIES } from '@/lib/session-cookie'

// 미들웨어가 자동 세션 초기화를 위해 호출하는 내부 엔드포인트.
// 쿼리 파라미터:
//   t    : 인증 토큰 (BENCHMARK_RESET_TOKEN 와 일치 시 통과)
//   u    : 로그인할 사용자 이메일
//   next : 로그인 후 이동할 경로

const RESET_TOKEN = process.env.BENCHMARK_RESET_TOKEN ?? 'benchmark-reset-2024'
const NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET ?? 'karrot-market-nextauth-secret-2024'
const NEXTAUTH_URL = process.env.NEXTAUTH_URL ?? 'http://localhost:8081'
const SESSION_MAX_AGE = 30 * 24 * 60 * 60
const DEFAULT_PASSWORD = 'password123'

function isInternalUserEmail(email: string) {
  return /^user\d+@karrot\.test$/i.test(email.trim())
}

function unauthorized() {
  return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
}

function buildRedirectUrl(callbackUrl: string) {
  const base = new URL(NEXTAUTH_URL)
  const url = new URL(callbackUrl || '/products', base)
  if (url.origin !== base.origin || !url.pathname.startsWith('/')) {
    return new URL('/products', base)
  }
  return url
}

async function createSessionToken(user: {
  id: string
  email: string
  name: string
  avatar: string | null
}) {
  return encode({
    secret: NEXTAUTH_SECRET,
    token: {
      sub: user.id,
      id: user.id,
      email: user.email,
      name: user.name,
      picture: user.avatar,
    },
    maxAge: SESSION_MAX_AGE,
  })
}

async function ensureInternalUser(email: string) {
  const normalized = email.trim().toLowerCase()
  if (!isInternalUserEmail(normalized)) return null
  const localPart = normalized.split('@')[0] ?? 'user001'
  const suffix = localPart.replace(/^user/i, '') || '001'
  const displayName = `사용자 ${suffix}`
  return db.user.upsert({
    where: { email: normalized },
    update: {},
    create: {
      email: normalized,
      password: await bcrypt.hash(DEFAULT_PASSWORD, 10),
      name: displayName,
      region: 'Seoul',
      temperature: 36.5,
    },
    select: { id: true, email: true, name: true, avatar: true },
  })
}

async function loginAs(email: string) {
  const normalized = email.trim().toLowerCase()
  let user = await db.user.findUnique({
    where: { email: normalized },
    select: { id: true, email: true, name: true, avatar: true },
  })
  if (!user) {
    user = await ensureInternalUser(normalized)
  }
  if (!user) return null
  const sessionToken = await createSessionToken(user)
  return { user, sessionToken }
}

function applySessionCookie(response: NextResponse, sessionToken: string) {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: sessionToken,
    httpOnly: true,
    sameSite: 'lax',
    // https 에서는 NextAuth 처럼 secure 를 켜야 __Secure- 쿠키가 받아들여진다
    secure: USE_SECURE_COOKIES,
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

export async function GET(req: NextRequest) {
  // 우선 헤더에서 읽고 (미들웨어가 rewrite 시 헤더로 주입), 헤더 없으면 쿼리 폴백 (외부 직접 호출 호환).
  const token =
    req.headers.get('x-init-token') ??
    req.headers.get('x-benchmark-token') ??
    req.nextUrl.searchParams.get('t')
  if (token !== RESET_TOKEN) return unauthorized()

  const email =
    req.headers.get('x-init-user')?.trim() ??
    req.nextUrl.searchParams.get('u')?.trim()
  const next =
    req.headers.get('x-init-next')?.trim() ??
    req.nextUrl.searchParams.get('next')?.trim() ??
    '/products'
  if (!email) {
    return NextResponse.json(
      { success: false, error: 'u is required' },
      { status: 400 },
    )
  }
  const result = await loginAs(email)
  if (!result) {
    return NextResponse.json(
      { success: false, error: 'User not found' },
      { status: 404 },
    )
  }
  const response = NextResponse.redirect(buildRedirectUrl(next))
  applySessionCookie(response, result.sessionToken)
  return response
}
