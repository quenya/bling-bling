import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { getAdminAccess, sendAdminMagicLink, signOutAdmin, subscribeToAuthChanges } from '@/services/adminAuth'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

interface AdminState { loading: boolean; user: User | null; isAdmin: boolean }
const AdminContext = createContext<AdminState>({ loading: true, user: null, isAdmin: false })

export const AdminAccessProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AdminState>({ loading: true, user: null, isAdmin: false })
  useEffect(() => {
    let active = true
    let revision = 0
    const refresh = async () => {
      const requestRevision = ++revision
      try {
        const access = await getAdminAccess()
        if (active && requestRevision === revision) setState({ loading: false, ...access })
      } catch {
        if (active && requestRevision === revision) setState({ loading: false, user: null, isAdmin: false })
      }
    }
    void refresh()
    const subscription = subscribeToAuthChanges(() => { void refresh() })
    return () => { active = false; subscription.unsubscribe() }
  }, [])
  return <AdminContext.Provider value={state}>{children}</AdminContext.Provider>
}

export const useAdminAccess = () => useContext(AdminContext)

export const AdminSignIn = () => {
  const { loading, user, isAdmin } = useAdminAccess()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  if (loading) return <div className="text-sm text-gray-500">관리자 권한 확인 중…</div>
  if (isAdmin) return <Button type="button" variant="outline" onClick={() => void signOutAdmin()}>로그아웃</Button>
  if (user) return <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-amber-700">이 계정은 관리자 권한이 없습니다. 공개 조회만 가능합니다.</p><Button type="button" variant="outline" onClick={() => void signOutAdmin()}>로그아웃</Button></div>
  return <form className="flex flex-wrap items-end gap-2" onSubmit={async event => {
    event.preventDefault(); setSending(true); setMessage('')
    try { await sendAdminMagicLink(email); setMessage('로그인 링크를 이메일로 보냈습니다.') }
    catch { setMessage('로그인 링크 발송에 실패했습니다.') }
    finally { setSending(false) }
  }}>
    <label className="text-sm text-gray-700">관리자 이메일<Input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
    <Button type="submit" disabled={sending}>{sending ? '발송 중…' : '매직 링크 받기'}</Button>
    {message && <span role="status" className="text-sm text-gray-600">{message}</span>}
  </form>
}
