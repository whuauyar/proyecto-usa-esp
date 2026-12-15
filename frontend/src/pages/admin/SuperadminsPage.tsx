import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import UsersManager from './UsersManager'

/** Superadmins: nadie puede desactivarse ni borrarse a sí mismo; siempre queda uno activo */
export default function SuperadminsPage() {
  const { t } = useTranslation()
  return (
    <div>
      <PageHeader title={t('admin.superadmins.title')} subtitle={t('admin.superadmins.subtitle')} />
      <div className="card p-4 sm:p-5">
        <UsersManager
          base="/admin/superadmins"
          emptyText={t('admin.superadmins.empty')}
          newLabel={t('admin.superadmins.new')}
        />
      </div>
    </div>
  )
}
