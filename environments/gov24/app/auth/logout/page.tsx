import { redirect } from 'next/navigation'
import { setAuthed } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function LogoutPage() {
  setAuthed(false)
  redirect('/')
}
