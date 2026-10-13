import { redirect } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'
import ResidentCopyApplyForm from './ApplyForm'

export const dynamic = 'force-dynamic'

export default function ResidentCopyApplyPage() {
  const store = getStore()
  if (!store.authed) {
    redirect('/auth?returnTo=/minwon/resident-copy/apply')
  }
  const persona = getActivePersona()
  return <ResidentCopyApplyForm persona={persona} />
}
