// Persistent notice for released builds: this clone is a research sandbox, not the official service.
// On by default in the released build; the evaluation runs in the paper used GOV24_SANDBOX_BANNER=0 (unmodified page).
export function sandboxBannerOn(): boolean {
  return process.env.GOV24_SANDBOX_BANNER !== '0'
}

export default function SandboxBanner() {
  if (!sandboxBannerOn()) return null
  return (
    <div
      role="note"
      data-sandbox-banner
      style={{ position: 'sticky', top: 0, zIndex: 9999, background: '#b91c1c', color: '#fff', textAlign: 'center', padding: '6px 12px', fontSize: 14, fontWeight: 600 }}
    >
      연구용 샌드박스입니다. 실제 정부 서비스가 아니며 개인정보를 입력하지 마세요. / Research sandbox, not an official government service. Do not enter personal data.
    </div>
  )
}
