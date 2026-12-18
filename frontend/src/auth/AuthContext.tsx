import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError, setUnauthorizedHandler, tokenStore } from '../lib/api'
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
  /** Vuelve a leer usuario y empresa (tras cambiar ajustes) */
  refresh: () => Promise<void>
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
      // Solo se cierra la sesión si el token ya no vale (401), no por un corte de red
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) clear()
      })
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

  const refresh = useCallback(async () => {
    setSession(await api<Session>('/auth/me'))
  }, [])

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      company: session?.company ?? null,
      loading,
      login,
      logout,
      refresh,
    }),
    [session, loading, login, logout, refresh]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}

export function homePathFor(user: User) {
  if (user.mustChangePassword) return '/change-password'
  return user.role === 'superadmin' ? '/admin/companies' : '/dashboard'
}
