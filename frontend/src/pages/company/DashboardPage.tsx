import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext'
import CompanyLogo from '../../components/CompanyLogo'
import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import type { Summary } from '../../lib/types'
import { money } from '../../lib/format'
import { waLink } from '../../lib/whatsapp'
import PublicLinkCard from '../../components/PublicLinkCard'
import { NotificationEmailWarning } from '../../components/NotificationEmailCard'
import { ESTIMATE_STATUSES } from './EstimatesPage'
import { INVOICE_STATUSES } from './InvoicesPage'

export default function DashboardPage() {
  const { t } = useTranslation()
  const { user, company } = useAuth()
  if (!user || !company) return null

  const whatsappLink = company.whatsappNumber ? waLink(company.whatsappNumber) : null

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

      <NotificationEmailWarning />

      <PublicLinkCard company={company} />

      <SummaryCards />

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

function SummaryCards() {
  const { t } = useTranslation()
  const [summary, setSummary] = useState<Summary | null>(null)
  useEffect(() => {
    api<Summary>('/company/summary').then(setSummary).catch(() => {})
  }, [])

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/ratings" className="card flex items-center gap-4 p-5 transition hover:border-brand hover:shadow-md">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-yellow-100 text-xl">⭐</div>
          <div className="flex-1">
            <p className="text-sm text-slate-500">{t('summary.pendingRatings')}</p>
            <p className="text-3xl font-semibold text-brand">{summary?.pendingRatings ?? '…'}</p>
          </div>
        </Link>
        <Link to="/contacts" className="card flex items-center gap-4 p-5 transition hover:border-brand hover:shadow-md">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-100 text-xl">📨</div>
          <div className="flex-1">
            <p className="text-sm text-slate-500">{t('summary.newContacts')}</p>
            <p className="text-3xl font-semibold text-brand">{summary?.newContacts ?? '…'}</p>
          </div>
        </Link>
        <Link to="/customers" className="card flex items-center gap-4 p-5 transition hover:border-brand hover:shadow-md">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10 text-xl">👥</div>
          <div className="flex-1">
            <p className="text-sm text-slate-500">{t('summary.customers')}</p>
            <p className="text-3xl font-semibold text-brand">{summary?.customers ?? '…'}</p>
          </div>
        </Link>
        <Link to="/jobs" className="card flex items-center gap-4 p-5 transition hover:border-brand hover:shadow-md">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10 text-xl">🖌️</div>
          <div className="flex-1">
            <p className="text-sm text-slate-500">{t('summary.jobs')}</p>
            <p className="text-3xl font-semibold text-brand">{summary?.jobs ?? '…'}</p>
          </div>
        </Link>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <StatusTable
          title={t('summary.estimates')}
          link="/estimates"
          kind="estimate"
          statuses={ESTIMATE_STATUSES}
          data={summary?.estimates}
        />
        <StatusTable
          title={t('summary.invoices')}
          link="/invoices"
          kind="invoice"
          statuses={INVOICE_STATUSES}
          data={summary?.invoices}
        />
      </section>
    </>
  )
}

function StatusTable({
  title,
  link,
  kind,
  statuses,
  data,
}: {
  title: string
  link: string
  kind: 'estimate' | 'invoice'
  statuses: string[]
  data?: Partial<Record<string, { count: number; total: number }>>
}) {
  const { t } = useTranslation()
  const rows = statuses.filter((s) => data?.[s])
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <Link to={link} className="text-sm text-brand hover:underline">
          →
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">{t('summary.empty')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((s) => (
            <li key={s} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="w-28 font-medium text-slate-700">{t(`status.${kind}.${s}`)}</span>
              <span className="flex-1 text-slate-500">{t('summary.count', { count: data![s]!.count })}</span>
              <span className="font-semibold">{money(data![s]!.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
