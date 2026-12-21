import vine from '@vinejs/vine'
import { WORK_TYPES, JOB_STATUSES } from '#models/job'
import { INVOICE_STATUSES } from '#models/invoice'

type Meta = { companyId: number; id?: number }

const text = (max: number) => vine.string().trim().maxLength(max).nullable().optional()
const isoDate = () => vine.date({ formats: ['YYYY-MM-DD'] })

/** Clave foránea que debe pertenecer a la empresa del usuario */
const ownedBy = (table: string) =>
  vine
    .number()
    .positive()
    .withoutDecimals()
    .exists({
      table,
      column: 'id',
      filter: (db, _value, field) => {
        db.where('company_id', (field.meta as Meta).companyId)
      },
    })

// ---------- Clientes ----------
const customerFields = {
  address: text(300),
  cityStateZip: text(200),
  // externalCode (Customer ID) se autogenera: no se recibe
  email: vine.string().trim().email().maxLength(254).nullable().optional(),
  phone: text(30),
  notes: text(5000),
}
export const createCustomerValidator = vine.withMetaData<Meta>().create({
  name: vine.string().trim().minLength(2).maxLength(200),
  ...customerFields,
})
export const updateCustomerValidator = vine.withMetaData<Meta>().create({
  name: vine.string().trim().minLength(2).maxLength(200).optional(),
  ...customerFields,
})

// ---------- Obras ----------
const jobFields = {
  categoryId: ownedBy('portfolio_categories').nullable().optional(),
  address: text(300),
  workType: vine.enum(WORK_TYPES).optional(),
  status: vine.enum(JOB_STATUSES).optional(),
  description: text(5000),
}
export const createJobValidator = vine.withMetaData<Meta>().create({
  customerId: ownedBy('customers').nullable(),
  name: vine.string().trim().minLength(2).maxLength(200),
  ...jobFields,
})
export const updateJobValidator = vine.withMetaData<Meta>().create({
  customerId: ownedBy('customers').nullable().optional(),
  name: vine.string().trim().minLength(2).maxLength(200).optional(),
  // Portada: foto de la empresa (el controlador comprueba que sea de esta obra)
  coverPhotoId: ownedBy('job_photos').nullable().optional(),
  ...jobFields,
})
/** Formatos que se aceptan al subir; HEIC/HEIF se convierte a JPEG si el servidor puede */
export const PHOTO_EXTNAMES = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']
/** Límite de subida; después de procesar la foto debe ocupar como máximo 8 MB */
const photoFile = () => vine.file({ size: '20mb', extnames: PHOTO_EXTNAMES })

export const jobPhotoValidator = vine.create({
  photo: photoFile(),
  caption: text(300),
  captionEs: text(300),
  isPublic: vine.boolean().optional(),
  // Insertar en esta posición (1 = la primera); sin ella va al final
  position: vine.number().withoutDecimals().min(1).optional(),
})

export const replacePhotoValidator = vine.create({
  photo: photoFile(),
})

export const reorderPhotosValidator = vine.create({
  ids: vine.array(vine.number().positive().withoutDecimals()).minLength(1).maxLength(1000).distinct(),
})

export const deletePhotosValidator = vine.withMetaData<Meta>().create({
  photoIds: vine.array(ownedBy('job_photos')).minLength(1).maxLength(500).distinct(),
})
export const updateJobPhotoValidator = vine.withMetaData<Meta>().create({
  jobId: ownedBy('jobs').optional(),
  categoryId: ownedBy('portfolio_categories').nullable().optional(),
  caption: text(300),
  captionEs: text(300),
  isPublic: vine.boolean().optional(),
  position: vine.number().withoutDecimals().min(0).optional(),
})

// ---------- Líneas (presupuesto e invoice) ----------
const money = () => vine.number().min(-9_999_999).max(9_999_999)
const lines = () =>
  vine
    .array(
      vine.object({
        lineDate: isoDate().nullable().optional(),
        unitLabel: text(100),
        description: text(5000),
        men: vine.number().min(0).max(9999).nullable().optional(),
        hours: vine.number().min(0).max(99999).nullable().optional(),
        amount: money().nullable().optional(),
        costCode: text(50),
        isSectionHeader: vine.boolean().optional(),
      })
    )
    .maxLength(500)

// ---------- Presupuestos ----------
const estimateFields = {
  issueDate: isoDate(),
  validUntil: isoDate().nullable().optional(),
  termsText: text(5000),
  reminderText: text(2000),
  notes: text(5000),
  lines: lines(),
}
/** Cliente, dirección y obra escritos a mano: se buscan por nombre o se crean */
const customerJobFields = {
  customerName: vine.string().trim().minLength(2).maxLength(200).optional(),
  address: text(300),
  jobName: vine.string().trim().minLength(2).maxLength(200).optional(),
  /** Correo del cliente: se guarda en su ficha */
  customerEmail: vine.string().trim().email().maxLength(254).nullable().optional(),
}
export const createEstimateValidator = vine.withMetaData<Meta>().create({
  jobId: ownedBy('jobs').optional(),
  ...customerJobFields,
  number: vine.number().withoutDecimals().min(1).max(999999),
  ...estimateFields,
  status: vine.enum(['draft', 'sent', 'approved', 'rejected'] as const).optional(),
})
export const updateEstimateValidator = vine.withMetaData<Meta>().create({
  jobId: ownedBy('jobs').optional(),
  ...customerJobFields,
  number: vine.number().withoutDecimals().min(1).max(999999).optional(),
  issueDate: isoDate().optional(),
  validUntil: estimateFields.validUntil,
  termsText: estimateFields.termsText,
  reminderText: estimateFields.reminderText,
  notes: estimateFields.notes,
  lines: lines().optional(),
})
export const estimateStatusValidator = vine.create({
  status: vine.enum(['draft', 'sent', 'approved', 'rejected', 'invoiced'] as const),
  /** Número definitivo para un presupuesto con numeración temporal (al pasar a enviado/aprobado) */
  number: vine.number().withoutDecimals().min(1).max(999999).optional(),
})
/** Copia: fecha del navegador (hoy en la zona horaria del usuario) */
export const copyEstimateValidator = vine.create({
  issueDate: isoDate().optional(),
})
export const voidEstimateValidator = vine.create({
  reason: vine.string().trim().minLength(3).maxLength(500),
})
export const exportEstimatesValidator = vine.create({
  ids: vine.array(vine.number().withoutDecimals().min(1)).minLength(1).maxLength(50).distinct(),
  format: vine.enum(['pdf', 'xlsx'] as const),
})
export const generateInvoiceValidator = vine.create({
  issueDate: isoDate().optional(),
  dueDate: isoDate().nullable().optional(),
})

// ---------- Invoices ----------
export const updateInvoiceValidator = vine.create({
  issueDate: isoDate().optional(),
  dueDate: isoDate().nullable().optional(),
  termsText: text(5000),
  reminderText: text(2000),
  notes: text(5000),
  lines: lines().optional(),
})
export const invoiceStatusValidator = vine.create({
  status: vine.enum(INVOICE_STATUSES),
})
