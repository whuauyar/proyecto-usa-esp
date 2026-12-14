import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import limiter from '@adonisjs/limiter/services/main'
import db from '@adonisjs/lucid/services/db'
import Company from '#models/company'
import User from '#models/user'

/**
 * Inglés por defecto: sin una elección del usuario (X-Locale) todo responde en inglés,
 * aunque el navegador pida español.
 */
test.group('Idioma por defecto', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => limiter.clear())

  test('las empresas y usuarios nuevos quedan en inglés', async ({ assert }) => {
    const company = await Company.create({ name: 'Acme', slug: 'acme-en', primaryColor: '#1F5C99' })
    const user = await User.create({
      email: 'new@acme.test',
      password: 'Secret123!',
      fullName: 'New',
      role: 'company_admin',
      companyId: company.id,
    })
    const row = await db.from('companies').where('id', company.id).select('default_locale').first()
    const urow = await db.from('users').where('id', user.id).select('locale').first()
    assert.equal(row.default_locale, 'en')
    assert.equal(urow.locale, 'en')
  })

  test('sin preferencia, la API responde en inglés aunque el navegador pida español', async ({
    client,
    assert,
  }) => {
    const res = await client
      .post('/auth/login')
      .header('accept-language', 'es-ES,es;q=0.9')
      .json({ email: 'nobody@acme.test', password: 'wrong-password' })
    res.assertStatus(400)
    assert.equal(res.body().errors[0].message, 'Invalid email or password')
  })

  test('con X-Locale es, la API responde en español', async ({ client, assert }) => {
    const res = await client
      .post('/auth/login')
      .header('x-locale', 'es')
      .json({ email: 'nobody@acme.test', password: 'wrong-password' })
    assert.equal(res.body().errors[0].message, 'Correo o contraseña incorrectos')
  })

  test('la página pública sin preferencia responde en inglés', async ({ client, assert }) => {
    mail.fake()
    await Company.create({ name: 'Acme', slug: 'acme-en', primaryColor: '#1F5C99' })
    const page = await client.get('/public/companies/acme-en')
    page.assertStatus(200)
    assert.equal(page.body().data.defaultLocale, 'en')

    const res = await client
      .post('/public/companies/acme-en/contact')
      .header('accept-language', 'es')
      .json({ name: 'Bob', email: 'bob@example.com', message: 'I need a quote please' })
    res.assertStatus(201)
    assert.equal(
      res.body().message,
      'Thank you. We received your message and will contact you soon'
    )
    mail.restore()
  })
})
