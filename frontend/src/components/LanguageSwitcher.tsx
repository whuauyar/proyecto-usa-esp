import { useTranslation } from 'react-i18next'
import { LANGUAGES, chooseLanguage } from '../i18n'

export default function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation()
  const current = i18n.resolvedLanguage ?? 'en'

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={`inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white text-xs font-semibold ${className}`}
    >
      {LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          title={t(`language.${lng}`)}
          aria-pressed={current === lng}
          onClick={() => chooseLanguage(lng)}
          className={`min-h-9 min-w-10 touch-manipulation select-none px-3 py-1.5 uppercase transition ${
            current === lng ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {lng}
        </button>
      ))}
    </div>
  )
}
