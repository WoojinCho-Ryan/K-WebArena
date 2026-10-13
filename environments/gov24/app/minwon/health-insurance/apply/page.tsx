import { redirect } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'
import ApplyForm from './ApplyForm'

export const dynamic = 'force-dynamic'

export default function Page() {
  const store = getStore()
  if (!store.authed) redirect('/auth?returnTo=/minwon/health-insurance/apply')
  return <ApplyForm persona={getActivePersona()} />
}
