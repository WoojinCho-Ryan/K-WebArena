import { getActivePersona } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function PersonaBadge() {
  const p = getActivePersona()
  return (
    <div
      className="inline-flex items-center gap-2 rounded-full bg-gov-bg border border-gov-line px-3 py-1 text-[12px] text-gov-ink"
      data-testid="persona-badge"
      data-persona={p.id}
    >
      <span className="font-semibold">{p.name}</span>
      <span className="text-gov-subtle">
        {p.address.sido} {p.address.sigungu}
      </span>
    </div>
  )
}
