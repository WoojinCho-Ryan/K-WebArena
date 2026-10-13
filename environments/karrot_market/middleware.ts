import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME } from '@/lib/session-cookie'
const RESET_TOKEN = process.env.BENCHMARK_RESET_TOKEN ?? 'benchmark-reset-2024'
const AUTO_LOGIN_EMAIL = process.env.BENCHMARK_AUTO_LOGIN_EMAIL ?? 'user001@karrot.test'

function isEnabled() {
  const value = (process.env.BENCHMARK_AUTO_LOGIN ?? '1').trim().toLowerCase()
  return value !== '0' && value !== 'false' && value !== 'off'
}

export function middleware(req: NextRequest) {
  if (!isEnabled()) {
    return NextResponse.next()
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return NextResponse.next()
  }

  if (req.cookies.get(SESSION_COOKIE_NAME)?.value) {
    return NextResponse.next()
  }

  // 자동 세션 초기화 — rewrite로 처리해 브라우저 주소창에 토큰이 포함된
  // 내부 경로가 노출되지 않게 한다. 토큰·이메일은 헤더로 전달 (rewrite 시
  // Next.js가 query param 을 route 까지 일관되게 전달하지 못하는 경우가
  // 있어 헤더로 우회).
  const loginUrl = new URL('/api/session/init', req.url)
  const initHeaders = new Headers(req.headers)
  initHeaders.set('x-init-token', RESET_TOKEN)
  initHeaders.set('x-init-user', AUTO_LOGIN_EMAIL)
  initHeaders.set('x-init-next', `${req.nextUrl.pathname}${req.nextUrl.search}`)

  return NextResponse.rewrite(loginUrl, {
    request: { headers: initHeaders },
  })
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|uploads).*)'],
}
