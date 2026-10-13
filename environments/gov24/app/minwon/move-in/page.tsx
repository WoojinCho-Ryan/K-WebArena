import { redirect } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'
import { SAMPLE_ADDRESSES } from '@/lib/sample_addresses'
import MoveInWizard from './MoveInWizard'

export const dynamic = 'force-dynamic'

export default function MoveInPage() {
  const store = getStore()
  if (!store.authed) {
    redirect('/auth?returnTo=/minwon/move-in')
  }
  const persona = getActivePersona()
  return <MoveInWizard persona={persona} addresses={SAMPLE_ADDRESSES} />
}
