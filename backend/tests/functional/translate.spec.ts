import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import limiter from '@adonisjs/limiter/services/main'
import Company from '#models/company'
import User from '#models/user'
import {
  AnthropicTranslationProvider,
  detectLanguage,
  setTranslationProvider,
  systemPrompt,
  translate,
  TranslationFailedError,
  type Lang,
  type TranslationProvider,
} from '#services/translation_service'

const SUPER = { email: 'super@test.local', password: 'Secret123!' }
const ADMIN = { email: 'a@acme.test', password: 'Secret123!' }

/** Proveedor simulado: no llama a ninguna API, registra las peticiones */
class FakeProvider implements TranslationProvider {
  calls: { text: string; source: Lang; target: Lang }[] = []
  constructor(private fail = false) {}
  async translate(text: string, source: Lang, target: Lang) {
    this.calls.push({ text, source, target })
    if (this.fail) throw new TranslationFailedError('boom')
    return `[${target}] ${text}`
  }
}

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  await User.create({ ...SUPER, fullName: 'Super', role: 'superadmin', companyId: null })
  await User.create({ ...ADMIN, fullName: 'Admin', role: 'company_admin', companyId: a.id })
}

async function tokenFor(client: any, creds: typeof ADMIN) {
  return (await client.post('/auth/login').json(creds)).body().data.token as string
}

test.group('Traducir ES⇄EN', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => limiter.clear(['memory']))
  group.each.teardown(() => setTranslationProvider(null))

  test('detecta el idioma y traduce al otro, conservando saltos de línea', async ({
    client,
    assert,
  }) => {
    await seed()
    const fake = new FakeProvider()
    setTranslationProvider(fake)
    const token = await tokenFor(client, ADMIN)

    const es = await client
      .post('/translate')
      .bearerToken(token)
      .json({ text: 'Pintar las paredes del baño\ncon dos manos de pintura' })
    es.assertStatus(200)
    assert.deepEqual(es.body().data, {
      text: '[en] Pintar las paredes del baño\ncon dos manos de pintura',
      source: 'es',
      target: 'en',
    })

    const en = await client
      .post('/translate')
      .bearerToken(token)
      .json({ text: 'Paint the walls and the ceiling with two coats' })
    en.assertStatus(200)
    assert.equal(en.body().data.target, 'es')
    assert.equal(en.body().data.text, '[es] Paint the walls and the ceiling with two coats')
  })

  test('respeta el idioma de destino pedido', async ({ client, assert }) => {
    await seed()
    const fake = new FakeProvider()
    setTranslationProvider(fake)
    const token = await tokenFor(client, SUPER)

    const res = await client
      .post('/translate')
      .bearerToken(token)
      .json({ text: '  Two coats of primer\n', target: 'es' })
    res.assertStatus(200)
    assert.equal(res.body().data.text, '[es] Two coats of primer')
    assert.deepEqual(fake.calls, [{ text: 'Two coats of primer', source: 'en', target: 'es' }])
  })

  test('sin clave de API responde 503 con un mensaje claro', async ({ client, assert }) => {
    await seed()
    setTranslationProvider(new AnthropicTranslationProvider(undefined, 'claude-haiku-5-5'))
    const token = await tokenFor(client, ADMIN)

    const res = await client
      .post('/translate')
      .bearerToken(token)
      .header('X-Locale', 'es')
      .json({ text: 'Hola' })
    res.assertStatus(503)
    assert.equal(res.body().errors[0].code, 'E_TRANSLATE_NOT_CONFIGURED')
    assert.include(res.body().errors[0].message, 'ANTHROPIC_API_KEY')
  })

  test('un fallo del proveedor responde 502', async ({ client, assert }) => {
    await seed()
    setTranslationProvider(new FakeProvider(true))
    const token = await tokenFor(client, ADMIN)

    const res = await client.post('/translate').bearerToken(token).json({ text: 'Hola mundo' })
    res.assertStatus(502)
    assert.equal(res.body().errors[0].code, 'E_TRANSLATE_FAILED')
  })

  test('valida el texto: vacío, demasiado largo o destino no válido', async ({ client }) => {
    await seed()
    setTranslationProvider(new FakeProvider())
    const token = await tokenFor(client, ADMIN)

    ;(await client.post('/translate').bearerToken(token).json({ text: '   ' })).assertStatus(422)
    ;(
      await client
        .post('/translate')
        .bearerToken(token)
        .json({ text: 'a'.repeat(5001) })
    ).assertStatus(422)
    ;(
      await client.post('/translate').bearerToken(token).json({ text: 'Hola', target: 'fr' })
    ).assertStatus(422)
  })

  test('requiere iniciar sesión', async ({ client }) => {
    setTranslationProvider(new FakeProvider())
    ;(await client.post('/translate').json({ text: 'Hola' })).assertStatus(401)
  })

  test('limita las traducciones por usuario', async ({ client }) => {
    await seed()
    setTranslationProvider(new FakeProvider())
    const token = await tokenFor(client, ADMIN)
    for (let i = 0; i < 60; i++) {
      ;(await client.post('/translate').bearerToken(token).json({ text: 'Hola' })).assertStatus(200)
    }
    ;(await client.post('/translate').bearerToken(token).json({ text: 'Hola' })).assertStatus(429)
  })

  test('translate() conserva los espacios de los bordes', async ({ assert }) => {
    setTranslationProvider(new FakeProvider())
    const result = await translate('\n  Dos manos de pintura \n')
    assert.equal(result.text, '\n  [en] Dos manos de pintura \n')
  })

  test('detección de idioma y prompt', ({ assert }) => {
    assert.equal(detectLanguage('Limpieza y preparación de superficies'), 'es')
    assert.equal(detectLanguage('Surface preparation and cleanup'), 'en')
    assert.equal(detectLanguage('¿Incluye materiales?'), 'es')
    const prompt = systemPrompt('es', 'en')
    assert.include(prompt, 'line break')
    assert.include(prompt, 'painting')
    assert.include(prompt, 'translation only')
  })
})
