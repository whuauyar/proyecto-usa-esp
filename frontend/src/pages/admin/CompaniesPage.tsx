import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Company } from '../../lib/types'
import Modal from '../../components/Modal'
import CompanyLogo from '../../components/CompanyLogo'
import CompanyForm from './CompanyForm'
import CompanyUsers from './CompanyUsers'
import CompanyBackup from '../../components/CompanyBackup'
import CompanyMailEditor from '../../components/CompanyMailEditor'
import DocumentTextsEditor from '../../components/DocumentTextsEditor'

export default function CompaniesPage() {
  const { t } = useTranslation()
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [formFor, setFormFor] = useState<Company | 'new' | null>(null)
  const [usersFor, setUsersFor] = useState<Company | null>(null)
  const [mailFor, setMailFor] = useState<Company | null>(null)
  const [backupFor, setBackupFor] = useState<Company | null>(null)
  const [textsFor, setTextsFor] = useState<Company | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setCompanies(await api<Company[]>('/admin/companies'))
      setError(null)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleDelete(company: Company) {
    if (!window.confirm(t('admin.confirmDeleteCompany', { name: company.name }))) return
    try {
      await api(`/admin/companies/${company.id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t('admin.title')}</h1>
          <p className="text-sm text-slate-500">{t('admin.subtitle')}</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setFormFor('new')}>
          + {t('admin.newCompany')}
        </button>
      </div>

      {error != null && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage(error)}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">{t('common.loading')}</p>
      ) : companies.length === 0 ? (
        <p className="card p-10 text-center text-slate-500">{t('admin.empty')}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {companies.map((company) => (
            <article key={company.id} className="card overflow-hidden">
              <div className="h-1.5" style={{ backgroundColor: company.primaryColor }} />
              <div className="flex gap-4 p-5">
                <CompanyLogo company={company} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate font-semibold text-slate-900">{company.name}</h2>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        company.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {company.isActive ? t('common.active') : t('common.inactive')}
                    </span>
                  </div>
                  <p className="truncate font-mono text-xs text-slate-500">/{company.slug}</p>
                  <p className="mt-2 text-sm text-slate-600">
                    {[company.industry, company.phone, company.defaultLocale.toUpperCase()]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setFormFor(company)}>
                  {t('common.edit')}
                </button>
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setUsersFor(company)}>
                  {t('admin.manageAdmins')}
                </button>
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setTextsFor(company)}>
                  {t('documentTexts.title')}
                </button>
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setMailFor(company)}>
                  {t('nav.companyMail')}
                </button>
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setBackupFor(company)}>
                  {t('nav.backup')}
                </button>
                <Link to={`/admin/companies/${company.id}/public-page`} className="btn-secondary px-3 py-1.5">
                  {t('hero.title')}
                </Link>
                <button
                  type="button"
                  className="btn-danger ml-auto px-3 py-1.5"
                  onClick={() => handleDelete(company)}
                >
                  {t('common.delete')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {formFor && (
        <Modal
          wide
          title={formFor === 'new' ? t('admin.newCompany') : t('admin.editCompany')}
          onClose={() => setFormFor(null)}
        >
          <CompanyForm
            company={formFor === 'new' ? undefined : formFor}
            onCancel={() => setFormFor(null)}
            onSaved={() => {
              setFormFor(null)
              load()
            }}
          />
        </Modal>
      )}

      {usersFor && (
        <Modal
          wide
          title={t('admin.users.title', { company: usersFor.name })}
          onClose={() => setUsersFor(null)}
        >
          <CompanyUsers company={usersFor} />
        </Modal>
      )}

      {mailFor && (
        <Modal wide title={`${t('companyMail.title')} · ${mailFor.name}`} onClose={() => setMailFor(null)}>
          <p className="mb-3 text-sm text-slate-500">{t('companyMail.subtitle')}</p>
          <CompanyMailEditor basePath={`/admin/companies/${mailFor.id}/mail`} />
        </Modal>
      )}

      {backupFor && (
        <Modal wide title={`${t('backup.title')} · ${backupFor.name}`} onClose={() => setBackupFor(null)}>
          <CompanyBackup basePath={`/admin/companies/${backupFor.id}/backup`} canRestore onRestored={load} />
        </Modal>
      )}

      {textsFor && (
        <Modal
          wide
          title={t('documentTexts.titleFor', { company: textsFor.name })}
          onClose={() => setTextsFor(null)}
        >
          <DocumentTextsEditor
            basePath={`/admin/companies/${textsFor.id}/document-texts`}
            defaultLocale={textsFor.defaultLocale}
          />
        </Modal>
      )}
    </div>
  )
}
