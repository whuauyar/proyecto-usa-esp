import type { Company, LogoBackground } from '../lib/types'

const LOGO_BG: Record<LogoBackground, string> = {
  white: 'bg-white',
  transparent: 'bg-transparent',
  dark: 'bg-slate-950',
}

export default function CompanyLogo({
  company,
  size = 40,
  background = 'white',
  className = '',
  wide = false,
}: {
  company: Pick<Company, 'name' | 'logoUrl' | 'primaryColor'>
  size?: number
  background?: LogoBackground
  className?: string
  /** Deja que un logo apaisado use más ancho (hasta 2,2 veces su alto) */
  wide?: boolean
}) {
  if (company.logoUrl) {
    return (
      <img
        src={company.logoUrl}
        alt={company.name}
        style={wide ? { height: size, width: 'auto', minWidth: size, maxWidth: size * 2.2 } : { height: size, width: size }}
        className={`rounded-lg object-contain ${LOGO_BG[background]} ${className}`}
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
