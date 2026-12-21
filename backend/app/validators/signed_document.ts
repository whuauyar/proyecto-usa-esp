import vine from '@vinejs/vine'
import { PHOTO_STAGES } from '#models/document_photo'
import { PHOTO_EXTNAMES } from '#validators/business'

/** Firma en pantalla: PNG en data URL (la del contratista sale de "Mi cuenta") */
const signatureImage = () => vine.string().maxLength(600_000)

export const signDocumentValidator = vine.create({
  role: vine.enum(['client', 'contractor'] as const),
  image: signatureImage().nullable().optional(),
  name: vine.string().trim().maxLength(200).nullable().optional(),
})

export const saveSignatureValidator = vine.create({ image: signatureImage() })

export const documentPhotoValidator = vine.create({
  photo: vine.file({ size: '20mb', extnames: PHOTO_EXTNAMES }),
  stage: vine.enum(PHOTO_STAGES),
  caption: vine.string().trim().maxLength(500).nullable().optional(),
})

export const documentPhotoCaptionValidator = vine.create({
  caption: vine.string().trim().maxLength(500).nullable(),
})
