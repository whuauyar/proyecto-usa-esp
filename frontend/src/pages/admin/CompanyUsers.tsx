import { useTranslation } from 'react-i18next'
import type { Company } from '../../lib/types'
import UsersManager from './UsersManager'

/** Administradores (company_admin) de una empresa */
export default function CompanyUsers({ company }: { company: Company }) {
  const { t } = useTranslation()
  return <UsersManager base={`/admin/companies/${company.id}/users`} emptyText={t('admin.users.empty')} />
}
