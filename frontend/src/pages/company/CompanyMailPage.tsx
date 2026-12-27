import { useTranslation } from 'react-i18next'
import CompanyMailEditor from '../../components/CompanyMailEditor'
import PageHeader from '../../components/PageHeader'

/** Admin de empresa: correo con el que se envían sus documentos y avisos */
export default function CompanyMailPage() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('companyMail.title')} subtitle={t('companyMail.subtitle')} />
      <CompanyMailEditor basePath="/company/mail" />
    </div>
  )
}
