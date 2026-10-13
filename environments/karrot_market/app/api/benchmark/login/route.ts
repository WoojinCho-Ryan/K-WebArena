import { NextRequest, NextResponse } from 'next/server'
import { encode } from 'next-auth/jwt'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { SESSION_COOKIE_NAME, USE_SECURE_COOKIES } from '@/lib/session-cookie'

const RESET_TOKEN = process.env.BENCHMARK_RESET_TOKEN ?? 'benchmark-reset-2024'
const NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET ?? 'karrot-market-nextauth-secret-2024'
const NEXTAUTH_URL = process.env.NEXTAUTH_URL ?? 'http://localhost:8081'
const SESSION_MAX_AGE = 30 * 24 * 60 * 60
const BENCHMARK_USER_PASSWORD = 'password123'

function isBenchmarkUserEmail(email: string) {
  return /^user\d+@karrot\.test$/i.test(email.trim())
}

function unauthorized() {
  return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
}

function buildRedirectUrl(_req: NextRequest, callbackUrl: string) {
  // Use NEXTAUTH_URL as base to get the correct host:port when behind Docker port mapping.
  // req.url would give the internal container URL (port 3000), not the mapped host port.
  const base = new URL(NEXTAUTH_URL)
  const url = new URL(callbackUrl || '/products', base)
  if (url.origin !== base.origin || !url.pathname.startsWith('/')) {
    return new URL('/products', base)
  }
  return url
}

async function createSessionToken(user: { id: string; email: string; name: string; avatar: string | null }) {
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

async function ensureBenchmarkUser(email: string) {
  const normalizedEmail = email.trim().toLowerCase()
  if (!isBenchmarkUserEmail(normalizedEmail)) return null

  const localPart = normalizedEmail.split('@')[0] ?? 'user001'
  const suffix = localPart.replace(/^user/i, '') || '001'
  const displayName = `Benchmark User ${suffix}`

  return db.user.upsert({
    where: { email: normalizedEmail },
    update: {},
    create: {
      email: normalizedEmail,
      password: await bcrypt.hash(BENCHMARK_USER_PASSWORD, 10),
      name: displayName,
      region: 'Seoul',
      temperature: 36.5,
    },
    select: { id: true, email: true, name: true, avatar: true },
  })
}

async function loginWithBenchmarkUser(email: string, callbackUrl: string) {
  const normalizedEmail = email.trim().toLowerCase()
  let user = await db.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true, avatar: true },
  })

  if (!user) {
    user = await ensureBenchmarkUser(normalizedEmail)
  }

  if (!user) {
    return null
  }

  const sessionToken = await createSessionToken(user)
  return { user, sessionToken, callbackUrl }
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
  const token = req.headers.get('x-benchmark-token') ?? req.nextUrl.searchParams.get('token')
  if (token !== RESET_TOKEN) return unauthorized()

  const email = req.nextUrl.searchParams.get('email')?.trim()
  const callbackUrl = req.nextUrl.searchParams.get('callbackUrl')?.trim() ?? '/products'

  if (!email) {
    return NextResponse.json({ success: false, error: 'email is required' }, { status: 400 })
  }

  const loginResult = await loginWithBenchmarkUser(email, callbackUrl)
  if (!loginResult) {
    return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 })
  }

  const response = NextResponse.redirect(buildRedirectUrl(req, callbackUrl))
  applySessionCookie(response, loginResult.sessionToken)
  return response
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('x-benchmark-token') ?? req.nextUrl.searchParams.get('token')
  if (token !== RESET_TOKEN) return unauthorized()

  const body = await req.json().catch(() => null)
  const email = String(body?.email ?? '').trim()
  const callbackUrl = String(body?.callbackUrl ?? '/products').trim()

  if (!email) {
    return NextResponse.json({ success: false, error: 'email is required' }, { status: 400 })
  }

  const loginResult = await loginWithBenchmarkUser(email, callbackUrl)
  if (!loginResult) {
    return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 })
  }

  const response = NextResponse.json({
    success: true,
    data: {
      id: loginResult.user.id,
      email: loginResult.user.email,
      name: loginResult.user.name,
      callbackUrl,
    },
  })
  applySessionCookie(response, loginResult.sessionToken)
  return response
}
