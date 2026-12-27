import { useTranslation } from 'react-i18next'
import CompanyBackup from '../../components/CompanyBackup'
import PageHeader from '../../components/PageHeader'

/** Admin de empresa: descargar una copia de sus datos */
export default function CompanyBackupPage() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t('backup.title')} subtitle={t('backup.subtitle')} />
      <div className="card p-5">
        <CompanyBackup basePath="/company/backup" />
      </div>
    </div>
  )
}
