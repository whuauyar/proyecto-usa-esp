import { Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { homePathFor, useAuth } from './auth/AuthContext'
import AppLayout from './components/AppLayout'
import RequireRole from './components/RequireRole'
import LoginPage from './pages/LoginPage'
import CompaniesPage from './pages/admin/CompaniesPage'
import DashboardPage from './pages/company/DashboardPage'
import DocumentTextsPage from './pages/company/DocumentTextsPage'
import NotFoundPage from './pages/NotFoundPage'

function HomeRedirect() {
  const { t } = useTranslation()
  const { user, loading } = useAuth()
  if (loading) return <p className="p-8 text-center text-slate-500">{t('common.loading')}</p>
  return <Navigate to={user ? homePathFor(user) : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AppLayout />}>
        <Route element={<RequireRole role="superadmin" />}>
          <Route path="/admin/companies" element={<CompaniesPage />} />
        </Route>
        <Route element={<RequireRole role="company_admin" />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/document-texts" element={<DocumentTextsPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
