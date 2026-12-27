import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import type { Company } from '../../lib/types'
import CompanyMailEditor from '../../components/CompanyMailEditor'
import Modal from '../../components/Modal'
import UsersManager from './UsersManager'
import type { SenderMail } from './UsersManager'

/** Administradores de una empresa: se les avisa con el correo configurado de esa empresa */
export default function CompanyUsers({ company }: { company: Company }) {
  const { t } = useTranslation()
  const mailPath = `/admin/companies/${company.id}/mail`
  const [mail, setMail] = useState<SenderMail | null>(null)
  const [configuring, setConfiguring] = useState(false)

  const loadMail = useCallback(() => {
    api<{ canSend: boolean; settings: { fromAddress: string } | null }>(mailPath)
      .then((r) => setMail({ canSend: r.canSend, from: r.canSend ? (r.settings?.fromAddress ?? null) : null }))
      // Si no se puede consultar, el servidor lo comprueba igualmente al guardar
      .catch(() => setMail(null))
  }, [mailPath])

  useEffect(loadMail, [loadMail])

  function closeMail() {
    setConfiguring(false)
    loadMail()
  }

  return (
    <div className="space-y-4">
      {mail?.canSend === false && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <p className="min-w-0 flex-1 basis-60">{t('admin.users.mailMissing')}</p>
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setConfiguring(true)}>
            {t('admin.users.configureMail')}
          </button>
        </div>
      )}
      <UsersManager base={`/admin/companies/${company.id}/users`} emptyText={t('admin.users.empty')} mail={mail} />
      {configuring && (
        <Modal wide title={`${t('companyMail.title')} · ${company.name}`} onClose={closeMail}>
          <p className="mb-3 text-sm text-slate-500">{t('companyMail.subtitle')}</p>
          <CompanyMailEditor basePath={mailPath} />
        </Modal>
      )}
    </div>
  )
}
