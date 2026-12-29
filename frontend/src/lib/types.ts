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
  /** Entró con una contraseña temporal: debe elegir la definitiva antes de seguir */
  mustChangePassword?: boolean
  initials: string
  /** Tiene firma guardada en "Mi cuenta" (para firmar contratos y recibos) */
  hasSignature?: boolean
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
  notificationEmail?: string | null
  timezone?: string
  registrationNumber?: string | null
  autoApproveRatings?: boolean
}

export interface ApiErrorItem {
  code: string
  message: string
  field?: string
  rule?: string
}

export interface Customer {
  id: number
  name: string
  address: string | null
  cityStateZip: string | null
  externalCode: string | null
  email: string | null
  phone: string | null
  notes: string | null
}

export type WorkType = 'interior' | 'exterior' | 'other'
export type JobStatus = 'active' | 'on_hold' | 'completed'

export interface JobPhoto {
  id: number
  /** null: foto subida al portafolio por categoría, sin obra */
  jobId: number | null
  url: string
  caption: string | null
  captionEs: string | null
  isPublic: boolean
  position: number
  categoryId: number | null
}

export interface Job {
  id: number
  customerId: number | null
  customer?: { id: number; name: string } | null
  name: string
  address: string | null
  workType: WorkType
  categoryId: number | null
  status: JobStatus
  description: string | null
  photos?: JobPhoto[]
  coverPhotoId: number | null
}

export interface DocLine {
  id?: number
  lineDate: string | null
  unitLabel: string | null
  description: string | null
  men: number | null
  hours: number | null
  amount: number
  costCode: string | null
  isSectionHeader: boolean
}

export type EstimateStatus = 'draft' | 'sent' | 'approved' | 'rejected' | 'invoiced' | 'void'
export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'void'

interface DocBase {
  id: number
  number: number
  customerId: number
  jobId: number
  issueDate: string
  subtotal: number
  total: number
  termsText: string | null
  reminderText: string | null
  notes: string | null
  customer?: Customer
  job?: { id: number; name: string; address: string | null; workType: WorkType }
  lines?: DocLine[]
}

export interface Estimate extends Omit<DocBase, 'number'> {
  /** null mientras tiene numeración temporal (copias): ver label */
  number: number | null
  tempNumber: number | null
  /** Número visible: "36" o "BORR-0001" */
  label: string
  copiedFromId: number | null
  voidReason: string | null
  voidedAt: string | null
  validUntil: string | null
  status: EstimateStatus
  sourceFile: string | null
  invoices?: { id: number; number: number; status: InvoiceStatus }[]
}

export interface Invoice extends DocBase {
  estimateId: number | null
  estimate?: { id: number; number: number }
  dueDate: string | null
  status: InvoiceStatus
  paidAt: string | null
}

export interface Summary {
  newContacts: number
  pendingRatings: number
  customers: number
  jobs: number
  estimates: Partial<Record<EstimateStatus, { count: number; total: number }>>
  invoices: Partial<Record<InvoiceStatus, { count: number; total: number }>>
}

export type ContactStatus = 'new' | 'contacted' | 'closed'

export interface ContactRequest {
  id: number
  name: string
  email: string
  phone: string | null
  message: string
  interest: string | null
  subject: string | null
  source: 'quote_form' | 'chat_widget'
  notifiedAt: string | null
  notifyError: string | null
  locale: string
  status: ContactStatus
  createdAt: string
}

export interface PublicCompany {
  name: string
  slug: string
  logoUrl: string | null
  primaryColor: string
  secondaryColor: string | null
  industry: string | null
  licenseInfo: string | null
  insuranceInfo: string | null
  phone: string | null
  email: string | null
  whatsappNumber: string | null
  address: string | null
  /** Zona donde trabaja, p. ej. "Providence, Rhode Island" */
  serviceArea?: string | null
  defaultLocale: Locale
  hero?: PublicHero
  /** Título, descripción y presentación por idioma (los calcula el backend) */
  seo?: Record<Locale, { title: string; description: string; about: string | null }>
  /** Saludo del panel de mensajes; null = texto por defecto */
  chatGreeting?: { es: string | null; en: string | null }
}

export type LogoBackground = 'white' | 'transparent' | 'dark'

export type HeroBackground =
  | { type: 'none' }
  | { type: 'image'; imageUrl: string }
  | { type: 'video'; videoUrl: string; posterUrl: string | null }

export type HeroMedia =
  | { type: 'none' }
  | { type: 'image'; imageUrl: string }
  | { type: 'video'; videoUrl: string; posterUrl: string | null }
  | { type: 'embed'; provider: 'youtube' | 'vimeo'; embedUrl: string; thumbnailUrl: string | null }

export interface PublicHero {
  background: HeroBackground
  overlay: number
  media: HeroMedia
  logoBackground: LogoBackground
}

export type HeroSlot = 'bg-image' | 'bg-video' | 'media-image' | 'media-video'

export interface HeroSettings {
  bgType: 'none' | 'image' | 'video'
  bgPhotoId: number | null
  overlay: number
  mediaType: 'none' | 'image' | 'video' | 'embed'
  mediaPhotoId: number | null
  embedUrl: string | null
  logoBackground: LogoBackground
  chatGreetingEs: string | null
  chatGreetingEn: string | null
  serviceArea: string | null
  aboutEs: string | null
  aboutEn: string | null
  files: Record<HeroSlot, string | null>
  preview: PublicHero
}

export interface RatingSummary {
  average: number
  count: number
}

/** Obra con sus fotos públicas. id null: fotos subidas por categoría, sin obra ni calificación */
export interface PublicJobGallery {
  id: number | null
  name: string | null
  workType: WorkType | null
  categoryId: number | null
  rating: RatingSummary | null
  photos: {
    id: number
    /** Original (visor ampliado) */
    url: string
    /** Miniatura WebP de 640 px (o el original si aún no existe) */
    thumbUrl?: string
    /** Versión WebP de 1920 px para el fondo del hero (o el original) */
    largeUrl?: string
    caption: string | null
    captionEs?: string | null
    categoryId: number | null
  }[]
}

export interface PublicCategory {
  id: number
  slug: string
  nameEs: string
  nameEn: string
}

export interface PublicGalleryResponse {
  data: PublicJobGallery[]
  categories: PublicCategory[]
}

export interface PortfolioCategory extends PublicCategory {
  position: number
  isActive: boolean
}

export type RatingStatus = 'pending' | 'approved' | 'hidden'

export interface Rating {
  id: number
  jobId: number
  job?: { id: number; name: string }
  stars: number
  comment: string | null
  authorName: string | null
  status: RatingStatus
  moderationReason: string | null
  createdAt: string
}

// ---------- Pre-contratos y contratos ----------
export type ContractKind = 'pre_contract' | 'contract'
export type ContractStatus = 'draft' | 'sent' | 'signed' | 'void'
export type PaymentKind = 'deposit' | 'progress' | 'final'

export interface ContractPayment {
  id?: number
  kind: PaymentKind
  amount: number | null
  percent: number | null
  milestone: string | null
  dueCondition: string | null
}

export interface Contract {
  id: number
  kind: ContractKind
  label: string
  number: number | null
  tempNumber: number | null
  status: ContractStatus
  locale: 'es' | 'en'
  customerId: number | null
  jobId: number | null
  estimateId: number | null
  fromContractId: number | null
  copiedFromId: number | null
  contractDate: string
  clientName: string | null
  clientPhone: string | null
  clientAddress: string | null
  contractorName: string | null
  contractorPhone: string | null
  contractorAddress: string | null
  contractorRegistration: string | null
  scopeDescription: string | null
  totalPrice: number | null
  startDate: string | null
  endDate: string | null
  terminationNoticeDays: number | null
  clausesLocked: boolean
  signedAt: string | null
  voidReason: string | null
  voidedAt: string | null
  notes: string | null
  customer?: { id: number; name: string; email?: string | null } | null
  job?: { id: number; name: string; address: string | null } | null
  estimate?: { id: number; number: number | null; tempNumber: number | null } | null
  fromContract?: { id: number; label: string } | null
  payments?: ContractPayment[]
  signatures?: DocumentSignatures
  photos?: DocumentPhoto[]
}

export type SignerRole = 'client' | 'contractor'
export interface DocumentSignature {
  name: string | null
  signedAt: string | null
  /** PNG en data URL; solo viene en el detalle */
  image?: string
}
export interface DocumentSignatures {
  client: DocumentSignature | null
  contractor: DocumentSignature | null
}
export type PhotoStage = 'before' | 'after'
export interface DocumentPhoto {
  id: number
  stage: PhotoStage
  /** Descripción de la foto (sale debajo en el PDF) */
  caption: string | null
  position: number
  url: string
  thumbUrl: string
  originalUrl: string
}

export type ReceiptStatus = 'draft' | 'signed' | 'void'
export type PaymentMethod = 'cash' | 'check' | 'card' | 'transfer' | 'zelle' | 'other'
export interface Receipt {
  id: number
  label: string
  number: number
  status: ReceiptStatus
  locale: 'es' | 'en'
  customerId: number | null
  jobId: number | null
  contractId: number | null
  receiptDate: string
  clientName: string | null
  clientAddress: string | null
  description: string | null
  details: string | null
  amount: number
  paymentMethod: PaymentMethod | null
  paymentReference: string | null
  notes: string | null
  voidReason: string | null
  voidedAt: string | null
  /** Se cambió después de tener las dos firmas */
  editedAfterSigningAt: string | null
  edits?: ReceiptEdit[]
  customer?: { id: number; name: string; email?: string | null } | null
  job?: { id: number; name: string; address: string | null } | null
  signatures: DocumentSignatures
  photos?: DocumentPhoto[]
}

export interface ReceiptEdit {
  id: number
  userName: string | null
  changes: Record<string, { from: string | null; to: string | null }>
  createdAt: string | null
}
