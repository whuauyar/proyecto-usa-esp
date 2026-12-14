import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext'
import DocumentTextsEditor from '../../components/DocumentTextsEditor'
import EstimateTemplateCard from '../../components/estimates/EstimateTemplateCard'

export default function DocumentTextsPage() {
  const { t } = useTranslation()
  const { company } = useAuth()

  return (
    <div className="space-y-4">
      <Link to="/dashboard" className="text-sm text-brand hover:underline">
        ← {t('documentTexts.back')}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t('documentTexts.title')}</h1>
        <p className="text-sm text-slate-500">{t('documentTexts.subtitle')}</p>
      </div>
      <div className="card p-4 sm:p-6">
        <DocumentTextsEditor
          basePath="/company/document-texts"
          defaultLocale={company?.defaultLocale ?? 'en'}
        />
      </div>
      <EstimateTemplateCard />
    </div>
  )
}
