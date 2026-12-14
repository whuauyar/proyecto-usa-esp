import { useTranslation } from 'react-i18next'

/** Servicios que se ofrecen en "Pide tu cotización" y en el panel de mensajes */
export const SERVICES = ['interior', 'exterior', 'other'] as const
export type Service = (typeof SERVICES)[number] | ''

/** Texto que se guarda en contact_requests.interest (en el idioma del visitante) */
export function useServiceLabel() {
  const { t } = useTranslation()
  return (service: Service) => (service ? t(`public.services.${service}`) : null)
}

/** Selector de "Servicio de interés" (opcional), compartido por los dos formularios */
export default function InterestSelect({
  value,
  onChange,
  id,
}: {
  value: Service
  onChange: (value: Service) => void
  id?: string
}) {
  const { t } = useTranslation()
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value as Service)}>
      <option value="">{t('public.form.interestNone')}</option>
      {SERVICES.map((s) => (
        <option key={s} value={s}>
          {t(`public.services.${s}`)}
        </option>
      ))}
    </select>
  )
}
