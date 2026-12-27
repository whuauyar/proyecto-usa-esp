/** Proveedores con servidor conocido: solo hacen falta el correo y su contraseña de aplicación */
export const PROVIDERS = {
  gmail: { label: 'Gmail / Google Workspace', host: 'smtp.gmail.com', port: 587 },
  yahoo: { label: 'Yahoo', host: 'smtp.mail.yahoo.com', port: 465 },
  icloud: { label: 'iCloud', host: 'smtp.mail.me.com', port: 587 },
} as const

export type ProviderKey = keyof typeof PROVIDERS | 'other'

const domainOf = (email: string) => email.trim().toLowerCase().split('@')[1] ?? ''

/** Hotmail, Outlook.com, Live y MSN ya no aceptan contraseña por SMTP (igual que en el backend) */
export const isMicrosoftPersonal = (email: string) => /^(hotmail|outlook|live|msn)\.[a-z.]+$/.test(domainOf(email))

/** Proveedor según el correo escrito; null si el dominio no lo dice */
export function providerFor(email: string): ProviderKey | null {
  const domain = domainOf(email)
  if (/^(gmail|googlemail)\.com$/.test(domain)) return 'gmail'
  if (/^(yahoo\.[a-z.]+|ymail\.com)$/.test(domain)) return 'yahoo'
  if (/^(icloud|me|mac)\.com$/.test(domain)) return 'icloud'
  return null
}

export function providerOfHost(host: string, port: number): ProviderKey {
  const keys = Object.keys(PROVIDERS) as (keyof typeof PROVIDERS)[]
  return keys.find((key) => PROVIDERS[key].host === host && PROVIDERS[key].port === port) ?? 'other'
}
