import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from '../lib/api'
import type { Company, User } from '../lib/types'

interface Session {
  user: User
  company: Company | null
}

interface AuthContextValue {
  user: User | null
  company: Company | null
  loading: boolean
  login: (email: string, password: string) => Promise<Session>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const clear = useCallback(() => {
    tokenStore.clear()
    setSession(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clear)
    if (!tokenStore.get()) {
      setLoading(false)
      return
    }
    api<Session>('/auth/me')
      .then(setSession)
      .catch(clear)
      .finally(() => setLoading(false))
  }, [clear])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api<Session & { token: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    tokenStore.set(result.token)
    const next = { user: result.user, company: result.company }
    setSession(next)
    return next
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      clear()
    }
  }, [clear])

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      company: session?.company ?? null,
      loading,
      login,
      logout,
    }),
    [session, loading, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}

export function homePathFor(user: User) {
  return user.role === 'superadmin' ? '/admin/companies' : '/dashboard'
}
