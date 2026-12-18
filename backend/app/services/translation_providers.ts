/**
 * Proveedores de traducción sin LLM:
 *   - DeepL (API REST, plan Free con clave terminada en ":fx": 500.000 caracteres al mes gratis)
 *   - MyMemory (gratis y sin clave; unos 500 bytes por consulta y 5.000 caracteres al día,
 *     50.000 si se indica un correo en MYMEMORY_EMAIL)
 */
import {
  TranslationFailedError,
  TranslationNotConfiguredError,
  TranslationQuotaError,
  type Lang,
  type TranslationProvider,
} from '#services/translation_types'

export type FetchFn = typeof globalThis.fetch

const TIMEOUT_MS = 20_000

/** Marcadores que no se traducen: {customer}, {{name}} */
const PLACEHOLDER = /\{\{?[\w.-]+\}?\}/g

function escapeXml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function decodeEntities(text: string) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
}

/** Divide en líneas conservando las vacías; traduce solo las que tienen texto. */
async function byLines(text: string, translateLines: (lines: string[]) => Promise<string[]>) {
  const lines = text.split(/\r?\n/)
  const idx = lines.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0)
  if (idx.length === 0) return text
  const out = await translateLines(idx.map((i) => lines[i].trim()))
  const result = [...lines]
  idx.forEach((lineIndex, k) => {
    const indent = lines[lineIndex].match(/^\s*/)![0]
    result[lineIndex] = indent + out[k]
  })
  return result.join('\n')
}

/* ------------------------------------------------------------------ DeepL */

export function deeplEndpoint(apiKey: string) {
  return apiKey.trim().endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate'
}

/** Envuelve los marcadores en <x>…</x> (ignore_tags=x) y escapa el resto como XML. */
export function protectPlaceholders(line: string) {
  let out = ''
  let last = 0
  for (const match of line.matchAll(PLACEHOLDER)) {
    out += escapeXml(line.slice(last, match.index)) + `<x>${escapeXml(match[0])}</x>`
    last = match.index! + match[0].length
  }
  return out + escapeXml(line.slice(last))
}

export function restorePlaceholders(line: string) {
  return decodeEntities(line.replace(/<\/?x>/g, ''))
}

export class DeepLTranslationProvider implements TranslationProvider {
  constructor(
    private apiKey: string | undefined,
    private fetchFn: FetchFn = globalThis.fetch
  ) {}

  async translate(text: string, source: Lang, target: Lang) {
    const key = this.apiKey?.trim()
    if (!key) throw new TranslationNotConfiguredError('DEEPL_API_KEY is not set')

    return byLines(text, async (lines) => {
      let response: Response
      try {
        response = await this.fetchFn(deeplEndpoint(key), {
          method: 'POST',
          headers: {
            'Authorization': `DeepL-Auth-Key ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: lines.map(protectPlaceholders),
            source_lang: source.toUpperCase(),
            target_lang: target === 'en' ? 'EN-US' : 'ES',
            preserve_formatting: true,
            tag_handling: 'xml',
            ignore_tags: ['x'],
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
      } catch (error) {
        throw new TranslationFailedError(`DeepL: ${(error as Error).message}`)
      }

      if (response.status === 403 || response.status === 401) {
        throw new TranslationNotConfiguredError('DeepL rejected the API key')
      }
      if (response.status === 456 || response.status === 429) {
        throw new TranslationQuotaError(`DeepL quota (${response.status})`)
      }
      if (!response.ok) throw new TranslationFailedError(`DeepL HTTP ${response.status}`)

      const data = (await response.json().catch(() => null)) as {
        translations?: { text: string }[]
      } | null
      const out = data?.translations?.map((t) => restorePlaceholders(t.text))
      if (!out || out.length !== lines.length) {
        throw new TranslationFailedError('DeepL: unexpected response')
      }
      return out
    })
  }
}

/* --------------------------------------------------------------- MyMemory */

export const MYMEMORY_MAX_BYTES = 450

const bytes = (s: string) => Buffer.byteLength(s, 'utf8')

/**
 * Trozos de como máximo `max` bytes: primero por frases y, si una frase
 * sigue siendo larga, por palabras.
 */
export function chunkLine(line: string, max = MYMEMORY_MAX_BYTES): string[] {
  if (bytes(line) <= max) return [line]
  const pieces = line.split(/(?<=[.!?;:])\s+/).flatMap((sentence) => {
    if (bytes(sentence) <= max) return [sentence]
    const words: string[] = []
    let current = ''
    for (const word of sentence.split(/\s+/)) {
      const next = current ? `${current} ${word}` : word
      if (bytes(next) > max && current) {
        words.push(current)
        current = word
      } else {
        current = next
      }
    }
    if (current) words.push(current)
    return words
  })
  // Junta frases cortas mientras quepan
  const chunks: string[] = []
  for (const piece of pieces) {
    const last = chunks[chunks.length - 1]
    if (last !== undefined && bytes(`${last} ${piece}`) <= max)
      chunks[chunks.length - 1] = `${last} ${piece}`
    else chunks.push(piece)
  }
  return chunks
}

export class MyMemoryTranslationProvider implements TranslationProvider {
  constructor(
    private email: string | undefined,
    private fetchFn: FetchFn = globalThis.fetch
  ) {}

  async translate(text: string, source: Lang, target: Lang) {
    return byLines(text, async (lines) => {
      const out: string[] = []
      for (const line of lines) {
        const parts: string[] = []
        for (const chunk of chunkLine(line)) parts.push(await this.#one(chunk, source, target))
        out.push(parts.join(' '))
      }
      return out
    })
  }

  async #one(q: string, source: Lang, target: Lang) {
    const url = new URL('https://api.mymemory.translated.net/get')
    url.searchParams.set('q', q)
    url.searchParams.set('langpair', `${source}|${target}`)
    if (this.email) url.searchParams.set('de', this.email)

    let response: Response
    try {
      response = await this.fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch (error) {
      throw new TranslationFailedError(`MyMemory: ${(error as Error).message}`)
    }
    if (response.status === 429) throw new TranslationQuotaError('MyMemory quota (HTTP 429)')
    const data = (await response.json().catch(() => null)) as {
      responseStatus?: number | string
      responseDetails?: string
      quotaFinished?: boolean
      responseData?: { translatedText?: string }
    } | null
    const translated = data?.responseData?.translatedText ?? ''
    const status = Number(data?.responseStatus)
    if (
      data?.quotaFinished ||
      status === 429 ||
      /MYMEMORY WARNING/i.test(translated) ||
      /MYMEMORY WARNING/i.test(data?.responseDetails ?? '')
    ) {
      throw new TranslationQuotaError('MyMemory daily quota reached')
    }
    if (!response.ok || status !== 200 || !translated.trim()) {
      throw new TranslationFailedError(
        `MyMemory: ${data?.responseDetails || `HTTP ${response.status}`}`
      )
    }
    return decodeEntities(translated).trim()
  }
}
