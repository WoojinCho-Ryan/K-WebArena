import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

const RESET_TOKEN = process.env.BENCHMARK_RESET_TOKEN ?? 'benchmark-reset-2024'

export async function GET(req: NextRequest) {
  const token = req.headers.get('x-benchmark-token') ?? req.nextUrl.searchParams.get('token')
  if (token !== RESET_TOKEN) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  const session = await getServerSession(authOptions)
  const user = session?.user as { id?: string; email?: string; name?: string } | undefined

  return NextResponse.json({
    success: Boolean(user?.id && user?.email),
    data: user
      ? {
          id: user.id ?? null,
          email: user.email ?? null,
          name: user.name ?? null,
        }
      : null,
  })
}
