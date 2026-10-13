import { redirect } from 'next/navigation'
import { getStore, getActivePersona } from '@/lib/store'
import ApplyForm from './ApplyForm'

export const dynamic = 'force-dynamic'

export default function FamilyRelationApplyPage() {
  const store = getStore()
  if (!store.authed) {
    redirect('/auth?returnTo=/minwon/family-relation/apply')
  }
  const persona = getActivePersona()
  return <ApplyForm persona={persona} />
}
