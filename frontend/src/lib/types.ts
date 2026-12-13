export type Role = 'superadmin' | 'company_admin'
export type Locale = 'es' | 'en'

export interface User {
  id: number
  companyId: number | null
  fullName: string
  email: string
  role: Role
  locale: Locale
  isActive: boolean
  initials: string
}

export interface Company {
  id: number
  name: string
  slug: string
  legalName: string | null
  logoUrl: string | null
  primaryColor: string
  secondaryColor: string | null
  whatsappNumber: string | null
  email: string | null
  phone: string | null
  address: string | null
  licenseInfo: string | null
  insuranceInfo: string | null
  industry: string | null
  defaultLocale: Locale
  isActive: boolean
}

export interface ApiErrorItem {
  code: string
  message: string
  field?: string
  rule?: string
}
