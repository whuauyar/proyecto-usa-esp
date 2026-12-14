import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext'
import PageHeader from '../../components/PageHeader'
import HeroSettingsEditor from '../../components/HeroSettingsEditor'
import NotificationEmailCard, { NotificationEmailWarning } from '../../components/NotificationEmailCard'

/** Panel → Página pública: cabecera con imagen o video, media destacada y logo */
export default function PublicPageSettings() {
  const { t } = useTranslation()
  const { company } = useAuth()
  if (!company) return null
  return (
    <div>
      <PageHeader title={t('hero.title')} subtitle={t('hero.subtitle')} />
      <div className="mb-5 space-y-3">
        <NotificationEmailWarning link={false} />
        <NotificationEmailCard />
      </div>
      <HeroSettingsEditor company={company} apiBase="/company/hero" />
    </div>
  )
}
