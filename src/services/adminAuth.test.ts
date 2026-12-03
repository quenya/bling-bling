import { describe, expect, it } from 'vitest'
import { isAuthorizedAdmin } from './adminAuthPolicy'

describe('isAuthorizedAdmin', () => {
  it('accepts only an authenticated user confirmed by the security RPC', () => {
    expect(isAuthorizedAdmin({ id: '1' }, true)).toBe(true)
    expect(isAuthorizedAdmin(null, true)).toBe(false)
    expect(isAuthorizedAdmin({ id: '1' }, false)).toBe(false)
  })
})
