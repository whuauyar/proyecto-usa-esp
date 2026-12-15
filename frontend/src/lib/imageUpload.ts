import i18n from '../i18n'
import { ApiError, tokenStore } from './api'
import type { ApiErrorItem } from './types'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'

/** Límite después de comprimir (el mismo que comprueba el servidor) */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
const MAX_SIDE = 2000
const QUALITY = 0.82

const isHeic = (file: File) => /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)

/** ¿El navegador sabe codificar WEBP? (Safari antiguo no) */
let webpSupport: boolean | null = null
function canEncodeWebp() {
  if (webpSupport === null) {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    webpSupport = c.toDataURL('image/webp').startsWith('data:image/webp')
  }
  return webpSupport
}

/**
 * Comprime una foto en el navegador antes de subirla: gira según EXIF, limita el lado mayor
 * a 2000 px y la vuelve a codificar (WEBP o JPEG al 82 %). Al pasar por un canvas se pierden
 * los metadatos (GPS incluido). Si el navegador no puede leerla (p. ej. HEIC en Chrome) se
 * sube tal cual y el servidor la convierte o la rechaza con un mensaje claro.
 */
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') && !isHeic(file)) return file
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return file
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, width, height)
    const type = canEncodeWebp() ? 'image/webp' : 'image/jpeg'
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY))
    if (!blob) return file
    // Una foto pequeña ya optimizada puede crecer al recodificar: se queda la más ligera
    // (salvo HEIC, que conviene convertir siempre)
    if (blob.size >= file.size && scale === 1 && !isHeic(file) && /jpe?g|png|webp/i.test(file.type)) return file
    const base = file.name.replace(/\.[^.]+$/, '') || 'photo'
    return new File([blob], `${base}.${type === 'image/webp' ? 'webp' : 'jpg'}`, { type, lastModified: Date.now() })
  } finally {
    bitmap.close()
  }
}

export interface UploadHandle<T> {
  promise: Promise<T>
  abort: () => void
}

/**
 * Sube un formulario con XHR para poder mostrar el progreso y cancelar.
 * Devuelve `data` de la respuesta, o lanza ApiError como `api()`.
 */
export function uploadWithProgress<T = unknown>(
  path: string,
  form: FormData,
  onProgress: (fraction: number) => void
): UploadHandle<T> {
  const xhr = new XMLHttpRequest()
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open('POST', `${BASE_URL}${path}`)
    xhr.setRequestHeader('Accept', 'application/json')
    xhr.setRequestHeader('X-Locale', i18n.resolvedLanguage ?? 'en')
    const token = tokenStore.get()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => {
      let data: any = null
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        data = null
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1)
        resolve((data && 'data' in data ? data.data : data) as T)
      } else {
        const items: ApiErrorItem[] = data?.errors ?? [{ code: 'E_SERVER_ERROR', message: xhr.statusText }]
        reject(new ApiError(xhr.status, items))
      }
    }
    xhr.onerror = () => reject(new ApiError(0, [{ code: 'E_NETWORK', message: i18n.t('errors.E_NETWORK') }]))
    xhr.onabort = () => reject(new ApiError(0, [{ code: 'E_ABORTED', message: i18n.t('photos.cancelled') }]))
    xhr.send(form)
  })
  return { promise, abort: () => xhr.abort() }
}

/** Mensaje de error de una subida: el de validación del campo si lo hay */
export function uploadErrorMessage(error: unknown, fallback: (e: unknown) => string) {
  if (error instanceof ApiError && error.status === 422) {
    const first = Object.values(error.fieldErrors)[0]
    if (first) return first
  }
  return fallback(error)
}
