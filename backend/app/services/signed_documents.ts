import drive from '@adonisjs/drive/services/main'
import db from '@adonisjs/lucid/services/db'
import sharp from 'sharp'
import { DateTime } from 'luxon'
import type Contract from '#models/contract'
import type Receipt from '#models/receipt'
import type User from '#models/user'
import DocumentPhoto from '#models/document_photo'
import type { PhotoStage } from '#models/document_photo'
import AppError from '#exceptions/app_error'
import { savePhotoFile } from '#services/photo_storage'
import { deletePhotoFiles, variantKey } from '#services/image_variants'

export type SignerRole = 'client' | 'contractor'
type Signable = Contract | Receipt
type Owner = { type: 'contract' | 'receipt'; doc: Signable }

/** Tamaño máximo de la firma ya decodificada (un trazo a mano pesa unos pocos KB) */
const MAX_SIGNATURE_BYTES = 400 * 1024
const PNG_PREFIX = 'data:image/png;base64,'

/**
 * Valida una firma dibujada en pantalla (PNG en data URL), comprueba que tenga trazos,
 * la recorta a su contenido, la limita a 900×300 px y la devuelve como PNG en data URL.
 */
export async function normalizeSignature(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith(PNG_PREFIX)) throw new AppError('E_SIGNATURE_INVALID', 422)
  const input = Buffer.from(dataUrl.slice(PNG_PREFIX.length), 'base64')
  if (!input.length || input.length > MAX_SIGNATURE_BYTES)
    throw new AppError('E_SIGNATURE_INVALID', 422)
  try {
    const meta = await sharp(input, { failOn: 'error' }).metadata()
    if (
      meta.format !== 'png' ||
      !meta.width ||
      !meta.height ||
      meta.width > 4000 ||
      meta.height > 4000
    ) {
      throw new Error('bad png')
    }
    // ¿Hay tinta? Sobre fondo blanco, algún píxel debe ser claramente oscuro
    // (stats() lee la imagen de entrada, por eso se aplana antes en un búfer)
    const flat = await sharp(input).flatten({ background: '#ffffff' }).grayscale().png().toBuffer()
    const stats = await sharp(flat).stats()
    if (stats.channels[0].min > 200) throw new Error('blank')
    let image = sharp(input).ensureAlpha()
    try {
      image = sharp(await image.trim({ threshold: 10 }).png().toBuffer())
    } catch {
      image = sharp(input).ensureAlpha()
    }
    const out = await image
      .resize({ width: 900, height: 300, fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9 })
      .toBuffer()
    return PNG_PREFIX + out.toString('base64')
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError('E_SIGNATURE_INVALID', 422)
  }
}

const COLUMNS = {
  client: { image: 'clientSignature', name: 'clientSignerName', at: 'clientSignedAt' },
  contractor: {
    image: 'contractorSignature',
    name: 'contractorSignerName',
    at: 'contractorSignedAt',
  },
} as const

/**
 * Pone la firma del cliente (dibujada ahora) o la del contratista (la guardada en
 * "Mi cuenta" del usuario conectado). No guarda: lo hace quien llama.
 */
export async function applySignature(
  doc: Signable,
  role: SignerRole,
  user: User,
  input: { image?: string | null; name?: string | null }
) {
  const cols = COLUMNS[role]
  let image: string
  let name: string | null
  if (role === 'contractor') {
    if (!user.signature) throw new AppError('E_NO_SAVED_SIGNATURE', 409)
    image = user.signature
    name =
      input.name?.trim() || user.fullName || ('contractorName' in doc ? doc.contractorName : null)
  } else {
    if (!input.image) throw new AppError('E_SIGNATURE_INVALID', 422)
    image = await normalizeSignature(input.image)
    name = input.name?.trim() || doc.clientName
  }
  doc.merge({ [cols.image]: image, [cols.name]: name, [cols.at]: DateTime.now() } as any)
}

export function clearSignature(doc: Signable, role: SignerRole) {
  const cols = COLUMNS[role]
  doc.merge({ [cols.image]: null, [cols.name]: null, [cols.at]: null } as any)
}

export const bothSigned = (doc: Signable) => Boolean(doc.clientSignature && doc.contractorSignature)

/** Firmas para la API: la imagen solo en el detalle (pesa unos KB) */
export function signaturesJson(doc: Signable, withImages: boolean) {
  const one = (role: SignerRole) => {
    const cols = COLUMNS[role]
    const image = doc[cols.image] as string | null
    if (!image) return null
    return {
      name: doc[cols.name] as string | null,
      signedAt: (doc[cols.at] as DateTime | null)?.toISO() ?? null,
      ...(withImages ? { image } : {}),
    }
  }
  return { client: one('client'), contractor: one('contractor') }
}

export function photoJson(p: DocumentPhoto) {
  return {
    id: p.id,
    stage: p.stage,
    caption: p.caption,
    position: p.position,
    url: p.url('lg'),
    thumbUrl: p.url('sm'),
    originalUrl: p.url(),
  }
}

const ownerColumn = (type: Owner['type']) => (type === 'contract' ? 'contract_id' : 'receipt_id')

/** Guarda una foto Antes/Después al final de su grupo */
export async function addDocumentPhoto(
  owner: Owner,
  stage: PhotoStage,
  file: { tmpPath?: string; extname?: string },
  caption: string | null = null
) {
  const { doc, type } = owner
  const { key, hasVariants } = await savePhotoFile(doc.companyId, `${type}s/${doc.id}`, file)
  try {
    return await db.transaction(async (trx) => {
      const last = await trx
        .from('document_photos')
        .where(ownerColumn(type), doc.id)
        .where('stage', stage)
        .max('position as max')
        .first()
      return DocumentPhoto.create(
        {
          companyId: doc.companyId,
          contractId: type === 'contract' ? doc.id : null,
          receiptId: type === 'receipt' ? doc.id : null,
          stage,
          caption,
          path: key,
          hasVariants,
          position: Number(last?.max ?? 0) + 1,
        },
        { client: trx }
      )
    })
  } catch (error) {
    await deletePhotoFiles(key)
    throw error
  }
}

export async function findDocumentPhoto(owner: Owner, photoId: number | string) {
  return DocumentPhoto.query()
    .where('company_id', owner.doc.companyId)
    .where(ownerColumn(owner.type), owner.doc.id)
    .where('id', photoId)
    .firstOrFail()
}

export async function removeDocumentPhoto(photo: DocumentPhoto) {
  await photo.delete()
  await deletePhotoFiles(photo.path)
}

/** Borra los archivos de todas las fotos de un documento (antes de borrar el documento) */
export async function deleteAllPhotoFiles(owner: Owner) {
  const photos = await DocumentPhoto.query().where(ownerColumn(owner.type), owner.doc.id)
  for (const p of photos) await deletePhotoFiles(p.path)
}

/**
 * Imagen JPEG (máx. 900 px) de una foto para el PDF: pdfmake no lee WEBP.
 * Si el archivo no está disponible devuelve null y el PDF sale sin esa foto.
 */
export async function photoForPdf(p: DocumentPhoto): Promise<string | null> {
  try {
    const source = p.hasVariants ? variantKey(p.path, 'lg') : p.path
    const bytes = Buffer.from(await drive.use().getBytes(source))
    const jpeg = await sharp(bytes)
      .rotate()
      .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer()
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`
  } catch {
    return null
  }
}

/** Fotos Antes / Después para el PDF, en dos columnas por fila */
export async function photosPdfSection(
  photos: DocumentPhoto[],
  labels: { title: string; before: string; after: string },
  { newPage = true, perRow = 2 } = {}
) {
  if (!photos.length) return []
  const width = perRow === 3 ? 160 : 250
  const blocks: any[] = []
  // El título y el nombre de cada grupo van pegados a su primera fila de fotos
  let heading: any[] = [{ text: labels.title, bold: true, fontSize: 12, margin: [0, 0, 0, 2] }]
  for (const stage of ['before', 'after'] as const) {
    const list = photos.filter((p) => p.stage === stage)
    if (!list.length) continue
    // Cada foto con su descripción debajo (si el archivo no está, se omite)
    const images = (
      await Promise.all(
        list.map(async (p) => ({ image: await photoForPdf(p), caption: p.caption }))
      )
    ).filter((x): x is { image: string; caption: string | null } => Boolean(x.image))
    const label = {
      text: stage === 'before' ? labels.before : labels.after,
      bold: true,
      margin: [0, 6, 0, 4],
    }
    for (let i = 0; i < images.length || i === 0; i += perRow) {
      const row = {
        columns: Array.from({ length: perRow }, (_, j) =>
          images[i + j]
            ? {
                stack: [
                  { image: images[i + j].image, fit: [width, (width * 3) / 4] },
                  images[i + j].caption
                    ? {
                        text: images[i + j].caption,
                        fontSize: 8,
                        color: '#444444',
                        margin: [0, 2, 0, 0],
                      }
                    : null,
                ].filter(Boolean),
              }
            : { text: '' }
        ),
        columnGap: 12,
        margin: [0, 0, 0, 8],
      }
      blocks.push({ stack: i === 0 ? [...heading, label, row] : [row], unbreakable: true })
      heading = []
    }
  }
  if (blocks.length) {
    blocks[0].margin = [0, newPage ? 0 : 16, 0, 0]
    if (newPage) blocks[0].pageBreak = 'before'
  }
  return blocks
}

/** Línea de firma del PDF: la imagen si la hay o la línea en blanco para firmar a mano */
export function signaturePdfBlock(
  label: string,
  dateLabel: string,
  signature: { image: string | null; name: string | null; at: DateTime | null },
  dateText: (d: DateTime | null) => string | null
) {
  const date = dateText(signature.at)
  if (!signature.image) {
    return {
      columns: [
        { width: '*', text: [label, ' ', { text: ' '.repeat(55), decoration: 'underline' }] },
        { width: 'auto', text: [dateLabel, ' ', '__/__/____'] },
      ],
      columnGap: 12,
      margin: [0, 14, 0, 0],
    }
  }
  return {
    margin: [0, 12, 0, 0],
    unbreakable: true,
    columns: [
      {
        width: '*',
        stack: [
          { text: label },
          { image: signature.image, fit: [200, 55], margin: [0, 2, 0, 0] },
          { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 240, y2: 0, lineWidth: 0.7 }] },
          signature.name ? { text: signature.name, fontSize: 9, margin: [0, 2, 0, 0] } : null,
        ].filter(Boolean),
      },
      {
        width: 'auto',
        text: [dateLabel, ' ', { text: ` ${date ?? ''} `, decoration: 'underline' }],
        margin: [0, 50, 0, 0],
      },
    ],
    columnGap: 12,
  }
}

export const signatureOf = (doc: Signable, role: SignerRole) => ({
  image: doc[COLUMNS[role].image] as string | null,
  name: doc[COLUMNS[role].name] as string | null,
  at: doc[COLUMNS[role].at] as DateTime | null,
})
