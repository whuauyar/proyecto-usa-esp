import vine from '@vinejs/vine'
import { PHOTO_EXTNAMES } from '#validators/business'

type Meta = { companyId: number; id?: number }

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

const categoryFields = {
  nameEs: vine.string().trim().minLength(2).maxLength(80),
  nameEn: vine.string().trim().minLength(2).maxLength(80),
  isActive: vine.boolean().optional(),
}

export const createCategoryValidator = vine.create(categoryFields)
export const updateCategoryValidator = vine.create({
  nameEs: categoryFields.nameEs.optional(),
  nameEn: categoryFields.nameEn.optional(),
  isActive: vine.boolean().optional(),
})
export const reorderCategoriesValidator = vine.withMetaData<Meta>().create({
  ids: vine.array(ownedBy('portfolio_categories')).minLength(1).maxLength(200),
})

/** Acciones sobre varias fotos a la vez (pantalla de asignación masiva) */
export const bulkPhotosValidator = vine.withMetaData<Meta>().create({
  photoIds: vine.array(ownedBy('job_photos')).minLength(1).maxLength(500),
  jobId: ownedBy('jobs').optional(),
  categoryId: ownedBy('portfolio_categories').nullable().optional(),
  isPublic: vine.boolean().optional(),
})

const caption = () => vine.string().trim().maxLength(300).nullable().optional()

/** Subida al portafolio eligiendo solo la categoría (sin obra) */
export const portfolioPhotoValidator = vine.withMetaData<Meta>().create({
  photo: vine.file({ size: '20mb', extnames: PHOTO_EXTNAMES }),
  categoryId: ownedBy('portfolio_categories'),
  caption: caption(),
  captionEs: caption(),
  isPublic: vine.boolean().optional(),
})

/** Texto de la foto (lo que se ve en la hoja del cuaderno), categoría y visibilidad */
export const updatePortfolioPhotoValidator = vine.withMetaData<Meta>().create({
  caption: caption(),
  captionEs: caption(),
  categoryId: ownedBy('portfolio_categories').nullable().optional(),
  isPublic: vine.boolean().optional(),
})

export { ownedBy }

/** Calificación pública de una obra. `website` es el campo trampa (honeypot). */
export const publicRatingValidator = vine.create({
  stars: vine.number().withoutDecimals().min(1).max(5),
  comment: vine.string().trim().maxLength(500).nullable().optional(),
  authorName: vine.string().trim().maxLength(80).nullable().optional(),
  website: vine.string().maxLength(500).nullable().optional(),
})

export const hideRatingValidator = vine.create({
  reason: vine.string().trim().minLength(3).maxLength(300),
})
