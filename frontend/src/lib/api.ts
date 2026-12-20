import i18n from '../i18n'
import type { ApiErrorItem } from './types'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'
const TOKEN_KEY = 'auth_token'

/** Sesión en localStorage; si el dispositivo lo bloquea, en memoria hasta cerrar la app. */
let memoryToken: string | null = null
export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return memoryToken
    }
  },
  set: (token: string) => {
    memoryToken = token
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      /* queda en memoria */
    }
  },
  clear: () => {
    memoryToken = null
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* nada que borrar */
    }
  },
}

/**
 * Error de la API. `code` se traduce con los archivos de idioma del frontend
 * (errors.<code>); los errores de validación vienen por campo.
 */
export class ApiError extends Error {
  status: number
  code: string
  items: ApiErrorItem[]

  constructor(status: number, items: ApiErrorItem[]) {
    super(items[0]?.message ?? 'API error')
    this.status = status
    this.code = items[0]?.code ?? 'unknown'
    this.items = items
  }

  /** Errores por campo, traducidos por regla: { email: 'Ingresa un correo válido' } */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const item of this.items) {
      if (!item.field || out[item.field]) continue
      const key = `validation.${(item.rule ?? "").replace(/\./g, "_")}`
      // Regla sin traducción propia: se usa el mensaje del servidor (ya viene en el idioma pedido)
      out[item.field] = i18n.exists(key) ? i18n.t(key) : item.message || i18n.t('validation.default')
    }
    return out
  }
}

/** Mensaje general traducido de un error cualquiera */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const key = `errors.${error.code}`
    return i18n.exists(key) ? i18n.t(key) : error.message
  }
  return i18n.t('errors.unknown')
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; raw?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Locale': i18n.resolvedLanguage ?? 'en',
  }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  const isForm = options.body instanceof FormData
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: isForm
        ? (options.body as FormData)
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    })
  } catch {
    throw new ApiError(0, [{ code: 'E_NETWORK', message: i18n.t('errors.E_NETWORK') }])
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    const items: ApiErrorItem[] = data?.errors ?? [
      { code: 'E_SERVER_ERROR', message: response.statusText },
    ]
    if (response.status === 401 && token) onUnauthorized?.()
    throw new ApiError(response.status, items)
  }

  if (options.raw) return data as T
  return (data && 'data' in data ? data.data : data) as T
}

/**
 * Abre un PDF protegido (necesita el token) en una pestaña nueva.
 */
export async function openPdf(path: string) {
  const tab = window.open('', '_blank')
  const headers: Record<string, string> = { 'X-Locale': i18n.resolvedLanguage ?? 'en' }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${BASE_URL}${path}`, { headers })
  if (!response.ok) {
    tab?.close()
    const data = await response.json().catch(() => null)
    throw new ApiError(response.status, data?.errors ?? [{ code: 'E_SERVER_ERROR', message: '' }])
  }
  const url = URL.createObjectURL(await response.blob())
  if (tab) {
    tab.location.href = url
  } else {
    // Ventanas emergentes bloqueadas: se descarga el archivo sin salir de la app
    const link = document.createElement('a')
    link.href = url
    link.download = path.split('/').filter(Boolean).slice(0, 2).join('-') + '.pdf'
    link.click()
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Nombre de archivo de la cabecera Content-Disposition (filename* en UTF-8 o filename) */
function fileNameFrom(header: string | null, fallback: string) {
  if (!header) return fallback
  const star = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (star) return decodeURIComponent(star[1])
  return header.match(/filename="([^"]+)"/i)?.[1] ?? fallback
}

/**
 * Descarga un archivo protegido (PDF, Excel, .zip) como adjunto, con el nombre que da el servidor.
 */
export async function downloadFile(path: string, options: { method?: string; body?: unknown } = {}, fallback = 'archivo') {
  const headers: Record<string, string> = { 'X-Locale': i18n.resolvedLanguage ?? 'en' }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError(0, [{ code: 'E_NETWORK', message: i18n.t('errors.E_NETWORK') }])
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(response.status, data?.errors ?? [{ code: 'E_SERVER_ERROR', message: response.statusText }])
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = fileNameFrom(response.headers.get('Content-Disposition'), fallback)
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
