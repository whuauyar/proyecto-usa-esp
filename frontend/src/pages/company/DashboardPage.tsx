import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext'
import CompanyLogo from '../../components/CompanyLogo'

const CARDS = [
  { key: 'clients', icon: '👥' },
  { key: 'jobs', icon: '🖌️' },
  { key: 'invoices', icon: '🧾' },
] as const

export default function DashboardPage() {
  const { t } = useTranslation()
  const { user, company } = useAuth()
  if (!user || !company) return null

  const whatsappLink = company.whatsappNumber
    ? `https://wa.me/1${company.whatsappNumber.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')}`
    : null

  return (
    <div className="space-y-6">
      <section
        className="overflow-hidden rounded-2xl text-white shadow-sm"
        style={{
          background: `linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 70%, black))`,
        }}
      >
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="rounded-xl bg-white/15 p-2">
            <CompanyLogo company={company} size={64} />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold sm:text-3xl">
              {t('dashboard.welcome', { name: user.fullName })}
            </h1>
            <p className="mt-1 text-white/80">{t('dashboard.subtitle', { company: company.name })}</p>
            {company.industry && (
              <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-medium">
                {company.industry}
              </span>
            )}
          </div>
        </div>
        <div className="h-1.5 bg-brand-2" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => (
          <div key={card.key} className="card relative p-5">
            <span className="absolute right-4 top-4 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
              {t('common.comingSoon')}
            </span>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10 text-xl">
              {card.icon}
            </div>
            <h2 className="font-semibold text-slate-900">{t(`dashboard.cards.${card.key}`)}</h2>
            <p className="mt-1 text-sm text-slate-500">{t(`dashboard.cards.${card.key}Desc`)}</p>
            <p className="mt-4 text-3xl font-semibold text-brand">0</p>
          </div>
        ))}
      </section>

      <Link
        to="/dashboard/document-texts"
        className="card flex items-center gap-4 p-5 transition hover:border-brand hover:shadow-md"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-xl">📝</div>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">{t('documentTexts.title')}</h2>
          <p className="text-sm text-slate-500">{t('documentTexts.cardDesc')}</p>
        </div>
        <span className="text-brand">→</span>
      </Link>

      <section className="card p-5">
        <h2 className="mb-3 font-semibold text-slate-900">{t('dashboard.contact')}</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">{t('dashboard.phone')}</dt>
            <dd className="font-medium">{company.phone ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">{t('dashboard.whatsapp')}</dt>
            <dd className="font-medium">
              {whatsappLink ? (
                <a href={whatsappLink} target="_blank" rel="noreferrer" className="text-brand underline">
                  {company.whatsappNumber}
                </a>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">{t('dashboard.license')}</dt>
            <dd className="font-medium">{company.licenseInfo ?? '—'}</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
