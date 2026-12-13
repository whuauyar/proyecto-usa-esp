import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import LanguageSwitcher from './LanguageSwitcher'
import CompanyLogo from './CompanyLogo'

const DEFAULT_PRIMARY = '#1F5C99'
const DEFAULT_SECONDARY = '#F2A900'

/**
 * Cabecera común. Si el usuario pertenece a una empresa, aplica sus colores
 * (variables CSS --brand-primary / --brand-secondary) a toda la interfaz.
 */
export default function AppLayout() {
  const { t } = useTranslation()
  const { user, company, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--brand-primary', company?.primaryColor ?? DEFAULT_PRIMARY)
    root.style.setProperty('--brand-secondary', company?.secondaryColor ?? DEFAULT_SECONDARY)
  }, [company])

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          {company ? (
            <CompanyLogo company={company} size={36} />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
              SA
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-slate-900">{company?.name ?? t('app.name')}</p>
            {user && <p className="truncate text-xs text-slate-500">{t(`roles.${user.role}`)}</p>}
          </div>
          <LanguageSwitcher />
          {user && (
            <div className="flex items-center gap-2">
              <span
                className="hidden h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 sm:flex"
                title={user.fullName}
              >
                {user.initials}
              </span>
              <button type="button" onClick={handleLogout} className="btn-secondary px-3 py-1.5">
                {t('common.logout')}
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
