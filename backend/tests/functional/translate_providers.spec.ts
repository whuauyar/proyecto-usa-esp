import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import limiter from '@adonisjs/limiter/services/main'
import Company from '#models/company'
import User from '#models/user'
import {
  AnthropicTranslationProvider,
  chooseProvider,
  createProvider,
  setTranslationProvider,
  TranslationNotConfiguredError,
  TranslationQuotaError,
} from '#services/translation_service'
import {
  chunkLine,
  DeepLTranslationProvider,
  deeplEndpoint,
  MyMemoryTranslationProvider,
  protectPlaceholders,
} from '#services/translation_providers'

type Call = { url: string; init?: RequestInit }

/** fetch simulado: registra las llamadas y responde con lo que devuelva `reply` */
function fakeFetch(reply: (call: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = []
  const fn = (async (input: string | URL | Request, init?: RequestInit) => {
    const call = { url: String(input), init }
    calls.push(call)
    const { status = 200, body } = reply(call)
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof globalThis.fetch
  return { fn, calls }
}

/** Respuesta de MyMemory que pone [en]/[es] delante del texto pedido */
function myMemoryEcho(call: Call) {
  const url = new URL(call.url)
  const target = url.searchParams.get('langpair')!.split('|')[1]
  return {
    body: {
      responseStatus: 200,
      responseData: { translatedText: `[${target}] ${url.searchParams.get('q')}` },
    },
  }
}

test.group('Traducción: selección del proveedor', () => {
  test('automática: DeepL, luego Anthropic y, sin claves, MyMemory', ({ assert }) => {
    assert.equal(chooseProvider({}), 'mymemory')
    assert.equal(chooseProvider({ ANTHROPIC_API_KEY: 'sk-ant-x' }), 'anthropic')
    assert.equal(chooseProvider({ DEEPL_API_KEY: 'k:fx', ANTHROPIC_API_KEY: 'sk-ant-x' }), 'deepl')
    assert.equal(chooseProvider({ DEEPL_API_KEY: '  ' }), 'mymemory')
    assert.equal(chooseProvider({ TRANSLATE_PROVIDER: 'mymemory', DEEPL_API_KEY: 'k' }), 'mymemory')

    assert.instanceOf(createProvider({}), MyMemoryTranslationProvider)
    assert.instanceOf(createProvider({ DEEPL_API_KEY: 'k:fx' }), DeepLTranslationProvider)
    assert.instanceOf(createProvider({ ANTHROPIC_API_KEY: 'x' }), AnthropicTranslationProvider)
  })

  test('DeepL elegido sin clave: no configurado', async ({ assert }) => {
    const provider = createProvider({ TRANSLATE_PROVIDER: 'deepl' })
    await assert.rejects(
      () => provider.translate('Hola', 'es', 'en'),
      TranslationNotConfiguredError
    )
  })
})

test.group('Traducción: DeepL', () => {
  test('usa el endpoint Free con claves :fx y el de pago con las demás', ({ assert }) => {
    assert.equal(deeplEndpoint('abc:fx'), 'https://api-free.deepl.com/v2/translate')
    assert.equal(deeplEndpoint('abc'), 'https://api.deepl.com/v2/translate')
  })

  test('protege los marcadores, envía idiomas y conserva los saltos de línea', async ({
    assert,
  }) => {
    const { fn, calls } = fakeFetch((call) => {
      const body = JSON.parse(String(call.init!.body))
      // Simula a DeepL: traduce el texto y deja intactas las etiquetas <x>
      return {
        body: {
          translations: body.text.map((t: string) => ({
            text: t.replace('Hola', 'Hello').replace('Gracias', 'Thanks'),
          })),
        },
      }
    })
    const provider = new DeepLTranslationProvider('key-123:fx', fn)
    const out = await provider.translate('Hola {customer}, A & B\n\nGracias {{name}}', 'es', 'en')

    assert.equal(out, 'Hello {customer}, A & B\n\nThanks {{name}}')
    assert.lengthOf(calls, 1)
    assert.equal(calls[0].url, 'https://api-free.deepl.com/v2/translate')
    assert.equal(
      (calls[0].init!.headers as Record<string, string>).Authorization,
      'DeepL-Auth-Key key-123:fx'
    )
    const sent = JSON.parse(String(calls[0].init!.body))
    assert.deepEqual(sent.text, ['Hola <x>{customer}</x>, A &amp; B', 'Gracias <x>{{name}}</x>'])
    assert.equal(sent.source_lang, 'ES')
    assert.equal(sent.target_lang, 'EN-US')
    assert.equal(sent.tag_handling, 'xml')
    assert.deepEqual(sent.ignore_tags, ['x'])
    assert.isTrue(sent.preserve_formatting)
  })

  test('destino español y cuota agotada (456)', async ({ assert }) => {
    const ok = fakeFetch(() => ({ body: { translations: [{ text: 'Dos manos' }] } }))
    await new DeepLTranslationProvider('k', ok.fn).translate('Two coats', 'en', 'es')
    assert.equal(JSON.parse(String(ok.calls[0].init!.body)).target_lang, 'ES')
    assert.equal(ok.calls[0].url, 'https://api.deepl.com/v2/translate')

    const quota = fakeFetch(() => ({ status: 456, body: { message: 'Quota exceeded' } }))
    await assert.rejects(
      () => new DeepLTranslationProvider('k:fx', quota.fn).translate('Hola', 'es', 'en'),
      TranslationQuotaError
    )
  })

  test('protectPlaceholders escapa el XML fuera de los marcadores', ({ assert }) => {
    assert.equal(protectPlaceholders('a < b {x}'), 'a &lt; b <x>{x}</x>')
  })
})

test.group('Traducción: MyMemory', () => {
  test('divide textos largos en trozos de menos de 450 bytes', ({ assert }) => {
    const sentence = 'Se pintarán todas las paredes interiores con dos manos de pintura. '
    const long = sentence.repeat(20).trim()
    const chunks = chunkLine(long)
    assert.isAbove(chunks.length, 1)
    for (const chunk of chunks) assert.isAtMost(Buffer.byteLength(chunk), 450)
    assert.equal(chunks.join(' '), long)

    // Una «frase» sin puntos se corta por palabras
    const words = 'pintura '.repeat(120).trim()
    const byWords = chunkLine(words)
    for (const chunk of byWords) assert.isAtMost(Buffer.byteLength(chunk), 450)
    assert.equal(byWords.join(' '), words)
  })

  test('traduce por líneas y trozos, y vuelve a unir conservando los saltos de línea', async ({
    assert,
  }) => {
    const { fn, calls } = fakeFetch(myMemoryEcho)
    const long = 'Se lijarán y pintarán las puertas. '.repeat(20).trim()
    const out = await new MyMemoryTranslationProvider(undefined, fn).translate(
      `Pintar paredes\n\n  Dos manos\n${long}`,
      'es',
      'en'
    )
    const lines = out.split('\n')
    assert.lengthOf(lines, 4)
    assert.equal(lines[0], '[en] Pintar paredes')
    assert.equal(lines[1], '')
    assert.equal(lines[2], '  [en] Dos manos')
    assert.isAbove(calls.length, 3)
    for (const call of calls) {
      const url = new URL(call.url)
      assert.equal(url.origin + url.pathname, 'https://api.mymemory.translated.net/get')
      assert.equal(url.searchParams.get('langpair'), 'es|en')
      assert.isAtMost(Buffer.byteLength(url.searchParams.get('q')!), 450)
      assert.isNull(url.searchParams.get('de'))
    }
  })

  test('envía MYMEMORY_EMAIL en el parámetro de y decodifica entidades', async ({ assert }) => {
    const { fn, calls } = fakeFetch(() => ({
      body: {
        responseStatus: 200,
        responseData: { translatedText: 'Owner&#39;s house &amp; garage' },
      },
    }))
    const out = await new MyMemoryTranslationProvider('ops@example.com', fn).translate(
      'Casa y garaje del dueño',
      'es',
      'en'
    )
    assert.equal(out, "Owner's house & garage")
    assert.equal(new URL(calls[0].url).searchParams.get('de'), 'ops@example.com')
  })

  test('cuota agotada: aviso MYMEMORY WARNING o responseStatus 429', async ({ assert }) => {
    const warning = fakeFetch(() => ({
      body: {
        responseStatus: 200,
        responseData: {
          translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY',
        },
      },
    }))
    await assert.rejects(
      () => new MyMemoryTranslationProvider(undefined, warning.fn).translate('Hola', 'es', 'en'),
      TranslationQuotaError
    )
    const status = fakeFetch(() => ({
      body: { responseStatus: 429, responseData: { translatedText: '' } },
    }))
    await assert.rejects(
      () => new MyMemoryTranslationProvider(undefined, status.fn).translate('Hola', 'es', 'en'),
      TranslationQuotaError
    )
  })
})

test.group('Traducción: respuesta de la API', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => limiter.clear(['memory']))
  group.each.teardown(() => setTranslationProvider(null))

  test('cuota gratis agotada responde 429 con un mensaje claro', async ({ client, assert }) => {
    const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
    await User.create({
      email: 'a@acme.test',
      password: 'Secret123!',
      fullName: 'Admin',
      role: 'company_admin',
      companyId: a.id,
    })
    const quota = fakeFetch(() => ({
      body: { responseStatus: 200, responseData: { translatedText: 'MYMEMORY WARNING: quota' } },
    }))
    setTranslationProvider(new MyMemoryTranslationProvider(undefined, quota.fn))
    const login = await client
      .post('/auth/login')
      .json({ email: 'a@acme.test', password: 'Secret123!' })
    const token = login.body().data.token as string

    const res = await client
      .post('/translate')
      .bearerToken(token)
      .header('X-Locale', 'es')
      .json({ text: 'Hola' })
    res.assertStatus(429)
    assert.equal(res.body().errors[0].code, 'E_TRANSLATE_QUOTA')
    assert.equal(res.body().errors[0].message, 'Se alcanzó el límite diario de traducción gratis')
  })
})
