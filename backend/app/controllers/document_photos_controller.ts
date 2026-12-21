import type { HttpContext } from '@adonisjs/core/http'
import drive from '@adonisjs/drive/services/main'
import DocumentPhoto from '#models/document_photo'
import AppError from '#exceptions/app_error'
import { variantKey } from '#services/image_variants'

/** GET /document-photos/:id/:size (URL firmada, sin token, para <img>) */
export default class DocumentPhotosController {
  async file({ request, params, response }: HttpContext) {
    if (!request.hasValidSignature()) throw AppError.forbidden()
    const photo = await DocumentPhoto.findOrFail(params.id)
    const size = params.size === 'sm' || params.size === 'lg' ? params.size : null
    let bytes: Uint8Array
    let type = photo.contentType
    if (size && photo.hasVariants) {
      bytes = await drive.use().getBytes(variantKey(photo.path, size))
      type = 'image/webp'
    } else {
      bytes = await drive.use().getBytes(photo.path)
    }
    response.header('Content-Type', type)
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Content-Security-Policy', "default-src 'none'; sandbox")
    response.header('Cross-Origin-Resource-Policy', 'cross-origin')
    response.header('Cache-Control', 'private, max-age=3600')
    return response.send(Buffer.from(bytes))
  }
}
