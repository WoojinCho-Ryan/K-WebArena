import type { Metadata } from 'next'
import './globals.css'
import { SessionProvider } from './providers'
import { ToastProvider } from '@/components/Toast'

export const metadata: Metadata = {
  title: '당근마켓 - 동네 중고거래',
  description: '가깝고 따뜻한 당신의 동네 거래',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SessionProvider>
          <ToastProvider>{children}</ToastProvider>
        </SessionProvider>
      </body>
    </html>
  )
}
