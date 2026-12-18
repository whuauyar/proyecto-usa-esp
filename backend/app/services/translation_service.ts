import Anthropic from '@anthropic-ai/sdk'
import env from '#start/env'

import {
  TranslationFailedError,
  TranslationNotConfiguredError,
  type Lang,
  type TranslationProvider,
} from '#services/translation_types'
import {
  DeepLTranslationProvider,
  MyMemoryTranslationProvider,
} from '#services/translation_providers'

export {
  TranslationFailedError,
  TranslationNotConfiguredError,
  TranslationQuotaError,
  type Lang,
  type TranslationProvider,
} from '#services/translation_types'

export const TRANSLATE_MAX_LENGTH = 5000

const ES_WORDS = new Set(
  'el la los las de del que y en un una unos unas por para con sin es son se al lo como más pero su sus este esta estos estas pintura pared paredes techo puertas mano obra trabajo incluye limpieza'.split(
    ' '
  )
)
const EN_WORDS = new Set(
  'the and of to in a an for with without is are be this that these those on at by from paint painting wall walls ceiling doors labor work includes cleanup'.split(
    ' '
  )
)

/**
 * Idioma probable del texto (solo español o inglés). Los signos propios del
 * español (ñ, tildes, ¿, ¡) pesan más que las palabras comunes.
 */
export function detectLanguage(text: string): Lang {
  const lower = text.toLowerCase()
  let es = (lower.match(/[ñáéíóú¿¡]/g) ?? []).length * 2
  let en = 0
  for (const word of lower.match(/[a-zñáéíóúü]+/g) ?? []) {
    if (ES_WORDS.has(word)) es++
    if (EN_WORDS.has(word)) en++
  }
  return es > en ? 'es' : 'en'
}

const NAMES: Record<Lang, string> = { es: 'Spanish', en: 'US English' }

export function systemPrompt(source: Lang, target: Lang) {
  return [
    `You translate text from ${NAMES[source]} to ${NAMES[target]} for a US painting and construction contractor (estimates, invoices, pre-contracts and contracts).`,
    'Reply with the translation only: no quotes, notes, explanations or headings.',
    'Keep every line break, bullet, list numbering and blank line exactly where it is.',
    'Do not change numbers, prices, amounts, percentages, measurements and units (sq ft, LF, gal, in, ft), dates, phone numbers, emails, URLs or document numbers.',
    'Leave proper names (people, companies, brands, product and color names, street addresses) untranslated.',
    'Leave placeholders such as {customer}, {number} or {{name}} exactly as they are.',
    'Use standard US construction and painting trade terms (e.g. drywall, trim, baseboards, primer, caulking, two coats, scope of work, change order, retainage).',
    `If the text is already in ${NAMES[target]}, return it unchanged.`,
  ].join('\n')
}

/** Traducción con la API de Anthropic (SDK oficial). */
export class AnthropicTranslationProvider implements TranslationProvider {
  #client: Anthropic | null = null

  constructor(
    private apiKey: string | undefined,
    private model: string
  ) {}

  async translate(text: string, source: Lang, target: Lang) {
    if (!this.apiKey) throw new TranslationNotConfiguredError('ANTHROPIC_API_KEY is not set')
    this.#client ??= new Anthropic({ apiKey: this.apiKey, maxRetries: 2, timeout: 60_000 })

    let response: Anthropic.Message
    try {
      response = await this.#client.messages.create({
        model: this.model,
        max_tokens: 8000,
        output_config: { effort: 'low' },
        system: systemPrompt(source, target),
        messages: [{ role: 'user', content: text }],
      })
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) {
        throw new TranslationNotConfiguredError('Invalid ANTHROPIC_API_KEY')
      }
      throw new TranslationFailedError(error instanceof Error ? error.message : String(error))
    }

    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      throw new TranslationFailedError(`Translation stopped: ${response.stop_reason}`)
    }
    const out = response.content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('')
      .trim()
    if (!out) throw new TranslationFailedError('Empty translation')
    return out
  }
}

export type ProviderName = 'deepl' | 'mymemory' | 'anthropic'

export type TranslationConfig = {
  TRANSLATE_PROVIDER?: ProviderName
  DEEPL_API_KEY?: string
  ANTHROPIC_API_KEY?: string
  TRANSLATE_MODEL?: string
  MYMEMORY_EMAIL?: string
}

/**
 * Proveedor según la configuración: TRANSLATE_PROVIDER si está definido; si no,
 * DeepL si hay DEEPL_API_KEY, luego Anthropic si hay ANTHROPIC_API_KEY y, sin
 * ninguna clave, MyMemory (gratis, sin registro).
 */
export function chooseProvider(config: TranslationConfig): ProviderName {
  if (config.TRANSLATE_PROVIDER) return config.TRANSLATE_PROVIDER
  if (config.DEEPL_API_KEY?.trim()) return 'deepl'
  if (config.ANTHROPIC_API_KEY?.trim()) return 'anthropic'
  return 'mymemory'
}

export function createProvider(
  config: TranslationConfig,
  fetchFn: typeof globalThis.fetch = globalThis.fetch
): TranslationProvider {
  switch (chooseProvider(config)) {
    case 'deepl':
      return new DeepLTranslationProvider(config.DEEPL_API_KEY, fetchFn)
    case 'anthropic':
      return new AnthropicTranslationProvider(
        config.ANTHROPIC_API_KEY || undefined,
        config.TRANSLATE_MODEL || 'claude-haiku-5-5'
      )
    default:
      return new MyMemoryTranslationProvider(config.MYMEMORY_EMAIL?.trim() || undefined, fetchFn)
  }
}

let provider: TranslationProvider | null = null

/** Proveedor en uso; se crea con la configuración del entorno la primera vez. */
export function translationProvider(): TranslationProvider {
  provider ??= createProvider({
    TRANSLATE_PROVIDER: env.get('TRANSLATE_PROVIDER'),
    DEEPL_API_KEY: env.get('DEEPL_API_KEY'),
    ANTHROPIC_API_KEY: env.get('ANTHROPIC_API_KEY'),
    TRANSLATE_MODEL: env.get('TRANSLATE_MODEL'),
    MYMEMORY_EMAIL: env.get('MYMEMORY_EMAIL'),
  })
  return provider
}

/** Cambia el proveedor (pruebas). null vuelve al de la configuración. */
export function setTranslationProvider(next: TranslationProvider | null) {
  provider = next
}

export async function translate(text: string, target?: Lang) {
  const to: Lang = target ?? (detectLanguage(text) === 'es' ? 'en' : 'es')
  const from: Lang = to === 'en' ? 'es' : 'en'
  // Conserva los espacios del principio y del final, que los proveedores suelen recortar
  const lead = text.match(/^\s*/)![0]
  const trail = text.slice(lead.length).match(/\s*$/)![0]
  const translated = await translationProvider().translate(text.trim(), from, to)
  return { text: lead + translated + trail, source: from, target: to }
}
