import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { homePathFor, useAuth } from './auth/AuthContext'
import AppLayout from './components/AppLayout'
import RequireRole from './components/RequireRole'
import LoginPage from './pages/LoginPage'
import {
  ChangePasswordRequiredPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './pages/PasswordRecoveryPages'
import AccountPage from './pages/AccountPage'
import SuperadminsPage from './pages/admin/SuperadminsPage'
import EmailDeliveryPage from './pages/admin/EmailDeliveryPage'
import DatabaseBackupPage from './pages/admin/DatabaseBackupPage'
import CompaniesPage from './pages/admin/CompaniesPage'
import DashboardPage from './pages/company/DashboardPage'
import DocumentTextsPage from './pages/company/DocumentTextsPage'
import CompanyMailPage from './pages/company/CompanyMailPage'
import NotFoundPage from './pages/NotFoundPage'
import CustomersPage from './pages/company/CustomersPage'
import JobsPage from './pages/company/JobsPage'
import JobDetailPage from './pages/company/JobDetailPage'
import EstimatesPage from './pages/company/EstimatesPage'
import EstimateEditorPage from './pages/company/EstimateEditorPage'
import InvoicesPage from './pages/company/InvoicesPage'
import InvoiceEditorPage from './pages/company/InvoiceEditorPage'
import ContractsPage from './pages/company/ContractsPage'
import ContractEditorPage from './pages/company/ContractEditorPage'
import ReceiptsPage from './pages/company/ReceiptsPage'
import ReceiptEditorPage from './pages/company/ReceiptEditorPage'
import ContactsPage from './pages/company/ContactsPage'
import PortfolioPage from './pages/company/PortfolioPage'
import RatingsPage from './pages/company/RatingsPage'
import PublicPageSettings from './pages/company/PublicPageSettings'
import AdminPublicPageSettings from './pages/admin/AdminPublicPageSettings'
import PublicCompanyPage from './pages/public/PublicCompanyPage'
const DevMailsPage = import.meta.env.DEV ? lazy(() => import('./pages/dev/DevMailsPage')) : null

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
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/change-password" element={<ChangePasswordRequiredPage />} />
      <Route path="/c/:slug" element={<PublicCompanyPage />} />
      {/* Solo desarrollo: no se incluye en el build de producción */}
      {DevMailsPage && (
        <Route path="/dev/mails" element={<Suspense fallback={null}><DevMailsPage /></Suspense>} />
      )}
      <Route element={<AppLayout />}>
        <Route path="/account" element={<AccountPage />} />
        <Route element={<RequireRole role="superadmin" />}>
          <Route path="/admin/companies" element={<CompaniesPage />} />
          <Route path="/admin/companies/:id/public-page" element={<AdminPublicPageSettings />} />
          <Route path="/admin/superadmins" element={<SuperadminsPage />} />
          <Route path="/admin/email" element={<EmailDeliveryPage />} />
          <Route path="/admin/database" element={<DatabaseBackupPage />} />
        </Route>
        <Route element={<RequireRole role="company_admin" />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/document-texts" element={<DocumentTextsPage />} />
          <Route path="/email" element={<CompanyMailPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />
          <Route path="/estimates" element={<EstimatesPage />} />
          <Route path="/estimates/new" element={<EstimateEditorPage key="new" />} />
          <Route path="/estimates/:id" element={<EstimateEditorPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/invoices/:id" element={<InvoiceEditorPage />} />
          <Route path="/contracts" element={<ContractsPage />} />
          <Route path="/contracts/new" element={<ContractEditorPage key="new" />} />
          <Route path="/contracts/:id" element={<ContractEditorPage />} />
          <Route path="/receipts" element={<ReceiptsPage />} />
          <Route path="/receipts/new" element={<ReceiptEditorPage key="new" />} />
          <Route path="/receipts/:id" element={<ReceiptEditorPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="/ratings" element={<RatingsPage />} />
          <Route path="/public-page" element={<PublicPageSettings />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
