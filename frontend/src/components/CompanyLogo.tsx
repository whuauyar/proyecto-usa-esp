import type { Company } from '../lib/types'

export default function CompanyLogo({
  company,
  size = 40,
}: {
  company: Pick<Company, 'name' | 'logoUrl' | 'primaryColor'>
  size?: number
}) {
  if (company.logoUrl) {
    return (
      <img
        src={company.logoUrl}
        alt={company.name}
        style={{ height: size, width: size }}
        className="rounded-lg bg-white object-contain"
      />
    )
  }
  const initials = company.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return (
    <div
      aria-label={company.name}
      style={{ height: size, width: size, backgroundColor: company.primaryColor }}
      className="flex shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
    >
      {initials}
    </div>
  )
}
