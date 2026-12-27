import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import LanguageSwitcher from './LanguageSwitcher'
import CompanyLogo from './CompanyLogo'
import { useCompanyFavicon } from '../lib/favicon'

const COMPANY_NAV = [
  { to: '/dashboard', key: 'dashboard', end: true },
  { to: '/customers', key: 'customers' },
  { to: '/jobs', key: 'jobs' },
  { to: '/estimates', key: 'estimates' },
  { to: '/contracts', key: 'contracts' },
  { to: '/receipts', key: 'receipts' },
  { to: '/contacts', key: 'contacts' },
  { to: '/portfolio', key: 'portfolio' },
  { to: '/ratings', key: 'ratings' },
  { to: '/public-page', key: 'publicPage' },
  { to: '/dashboard/document-texts', key: 'documentTexts' },
  { to: '/email', key: 'companyMail' },
] as const

const SUPERADMIN_NAV = [
  { to: '/admin/companies', key: 'companies' },
  { to: '/admin/superadmins', key: 'superadmins' },
  { to: '/admin/email', key: 'email' },
  { to: '/admin/database', key: 'backup' },
] as const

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
  // Logo de la empresa del usuario como icono de la pestaña
  useCompanyFavicon(company?.logoUrl)

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const location = useLocation()
  useEffect(() => setMenuOpen(false), [location.pathname])
  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  // Contraseña temporal: nada de la aplicación hasta elegir la definitiva
  if (user?.mustChangePassword) return <Navigate to="/change-password" replace />

  return (
    <div className="min-h-screen">
      <header className="sticky-safe-top z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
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
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title={user.fullName}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 hover:ring-2 hover:ring-brand/40"
              >
                {user.initials}
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
                >
                  <div className="border-b border-slate-100 px-4 py-2">
                    <p className="truncate text-sm font-medium text-slate-900">{user.fullName}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                  <Link role="menuitem" to="/account" className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    {t('account.title')}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                  >
                    {t('common.logout')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        {user?.role === 'superadmin' && (
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
            {SUPERADMIN_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {t(`nav.${item.key}`)}
              </NavLink>
            ))}
          </nav>
        )}
        {user?.role === 'company_admin' && (
          <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
            {COMPANY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {t(`nav.${item.key}`)}
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
