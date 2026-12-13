import { Navigate, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { homePathFor, useAuth } from '../auth/AuthContext'
import type { Role } from '../lib/types'

export default function RequireRole({ role }: { role: Role }) {
  const { t } = useTranslation()
  const { user, loading } = useAuth()

  if (loading) {
    return <p className="p-8 text-center text-slate-500">{t('common.loading')}</p>
  }
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={homePathFor(user)} replace />
  return <Outlet />
}
