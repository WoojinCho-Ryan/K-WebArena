import type { Metadata } from 'next'
import './globals.css'
import GovHeader from '@/components/GovHeader'
import GovFooter from '@/components/GovFooter'
import SandboxBanner, { sandboxBannerOn } from '@/components/SandboxBanner'

// Read GOV24_SANDBOX_BANNER at request time, not at build time.
export const dynamic = 'force-dynamic'

export function generateMetadata(): Metadata {
  const sandbox = sandboxBannerOn()
  return {
    title: sandbox ? '[연구용 샌드박스] 민원·보조금 포털 클론' : '정부24',
    description: sandbox ? '연구용 샌드박스. 실제 정부 서비스가 아닙니다.' : '대한민국 정부 대표 민원·보조금 포털',
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen flex flex-col bg-white">
        <SandboxBanner />
        <GovHeader />
        <main className="flex-1">{children}</main>
        <GovFooter />
      </body>
    </html>
  )
}
