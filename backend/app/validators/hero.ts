import vine from '@vinejs/vine'
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '#services/hero'

type Meta = { companyId: number }

/** Foto del portafolio: de la misma empresa y pública */
const portfolioPhoto = () =>
  vine
    .number()
    .positive()
    .withoutDecimals()
    .exists({
      table: 'job_photos',
      column: 'id',
      filter: (db, _value, field) => {
        db.where('company_id', (field.meta as Meta).companyId).where('is_public', true)
      },
    })

export const heroSettingsValidator = vine.withMetaData<Meta>().create({
  bgType: vine.enum(['none', 'image', 'video'] as const).optional(),
  bgPhotoId: portfolioPhoto().nullable().optional(),
  overlay: vine.number().withoutDecimals().min(0).max(80).optional(),
  mediaType: vine.enum(['none', 'image', 'video', 'embed'] as const).optional(),
  mediaPhotoId: portfolioPhoto().nullable().optional(),
  embedUrl: vine.string().trim().maxLength(300).nullable().optional(),
  logoBackground: vine.enum(['white', 'transparent', 'dark'] as const).optional(),
  chatGreetingEs: vine.string().trim().maxLength(500).nullable().optional(),
  chatGreetingEn: vine.string().trim().maxLength(500).nullable().optional(),
  serviceArea: vine.string().trim().maxLength(160).nullable().optional(),
  aboutEs: vine.string().trim().maxLength(1500).nullable().optional(),
  aboutEn: vine.string().trim().maxLength(1500).nullable().optional(),
})

export const heroImageValidator = vine.create({
  // Después de procesar debe ocupar como máximo 8 MB (ver image_processing)
  file: vine.file({ size: '20mb', extnames: [...IMAGE_EXTENSIONS, 'heic', 'heif'] }),
})
export const heroVideoValidator = vine.create({
  file: vine.file({ size: '40mb', extnames: VIDEO_EXTENSIONS }),
})
