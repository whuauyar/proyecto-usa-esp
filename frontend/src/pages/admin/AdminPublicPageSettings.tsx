import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../lib/api'
import type { Company } from '../../lib/types'
import PageHeader from '../../components/PageHeader'
import HeroSettingsEditor from '../../components/HeroSettingsEditor'

/** Superadmin: la misma pantalla "Página pública" para cualquier empresa */
export default function AdminPublicPageSettings() {
  const { t } = useTranslation()
  const { id } = useParams()
  const [company, setCompany] = useState<Company | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<Company>(`/admin/companies/${id}`).then(setCompany).catch((err) => setError(errorMessage(err)))
  }, [id])

  if (error) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
  if (!company) return <p className="text-slate-500">{t('common.loading')}</p>
  return (
    <div>
      <PageHeader
        title={`${t('hero.title')} · ${company.name}`}
        subtitle={t('hero.subtitle')}
        actions={
          <Link to="/admin/companies" className="btn-secondary">
            ← {t('admin.title')}
          </Link>
        }
      />
      <HeroSettingsEditor company={company} apiBase={`/admin/companies/${company.id}/hero`} />
    </div>
  )
}
