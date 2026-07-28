import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import * as authApi from '../../api/auth'
import { setAccessToken, setUnauthorizedHandler } from '../../api/client'
import { getMe } from '../../api/me'
import type { Me, Role } from '../../api/types'

export const STAFF_ROLES: Role[] = [
  'TEXNIKUM_OPERATOR',
  'TEXNIKUM_ADMIN',
  'REGION_VIEWER',
  'AGENCY_ADMIN',
  'SUPERADMIN',
]

interface AuthContextValue {
  user: Me | null
  loading: boolean
  login: (login: string, password: string) => Promise<{ mustChangePassword: boolean; me: Me }>
  logout: () => Promise<void>
  refetchMe: () => Promise<Me>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)

  async function refetchMe() {
    const me = await getMe()
    setUser(me)
    return me
  }

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null)
      setUser(null)
    })
    ;(async () => {
      try {
        await authApi.refresh().then((r) => setAccessToken(r.access))
        await refetchMe()
      } catch {
        setAccessToken(null)
        setUser(null)
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  async function login(loginId: string, password: string) {
    const res = await authApi.login(loginId, password)
    setAccessToken(res.access)
    const me = await refetchMe()
    return { mustChangePassword: res.must_change_password, me }
  }

  async function logout() {
    try {
      await authApi.logout()
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refetchMe }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
