// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AdminAccessProvider, AdminSignIn } from './AdminAccess'
import * as auth from '@/services/adminAuth'

vi.mock('@/services/adminAuth', () => ({
  getAdminAccess: vi.fn(), sendAdminMagicLink: vi.fn(), signOutAdmin: vi.fn(),
  subscribeToAuthChanges: vi.fn(() => ({ unsubscribe: vi.fn() })),
}))
afterEach(() => { cleanup(); vi.clearAllMocks() })
const renderSignIn = () => render(<AdminAccessProvider><AdminSignIn /></AdminAccessProvider>)

describe('AdminSignIn', () => {
  it('offers sign out to authenticated non-admins', async () => {
    vi.mocked(auth.getAdminAccess).mockResolvedValue({ user: { id: 'u' } as never, isAdmin: false })
    renderSignIn()
    expect(await screen.findByText(/이 계정은 관리자 권한이 없습니다/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }))
    expect(auth.signOutAdmin).toHaveBeenCalledOnce()
  })
  it('releases loading and shows sign-in after access check throws', async () => {
    vi.mocked(auth.getAdminAccess).mockRejectedValue(new Error('offline'))
    renderSignIn()
    expect(await screen.findByRole('button', { name: '매직 링크 받기' })).toBeTruthy()
  })
  it('does not let an older access response overwrite a newer auth event', async () => {
    let resolveOld!: (value: { user: null; isAdmin: boolean }) => void
    vi.mocked(auth.getAdminAccess)
      .mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
      .mockResolvedValueOnce({ user: null, isAdmin: false })
    renderSignIn()
    const callback = vi.mocked(auth.subscribeToAuthChanges).mock.calls[0][0]
    callback(null)
    await waitFor(() => expect(screen.getByRole('button', { name: '매직 링크 받기' })).toBeTruthy())
    resolveOld({ user: { id: 'old' } as never, isAdmin: true })
    await waitFor(() => expect(screen.getByRole('button', { name: '매직 링크 받기' })).toBeTruthy())
  })
})
