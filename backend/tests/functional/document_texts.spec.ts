import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Company from '#models/company'
import User from '#models/user'
import CompanyDocumentText from '#models/company_document_text'

const SUPER = { email: 'super@test.local', password: 'Secret123!' }
const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...SUPER, fullName: 'Super', role: 'superadmin', companyId: null })
  await User.create({ ...ADMIN_A, fullName: 'Admin A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'Admin B', role: 'company_admin', companyId: b.id })
  await CompanyDocumentText.create({
    companyId: b.id,
    documentType: 'invoice',
    key: 'footer',
    locale: 'en',
    content: 'Blue secret footer',
  })
  return { a, b }
}

async function tokenFor(client: any, creds: typeof SUPER) {
  return (await client.post('/auth/login').json(creds)).body().data.token as string
}

test.group('Textos de documentos', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('el company_admin guarda, actualiza y borra los textos de su empresa', async ({
    client,
    assert,
  }) => {
    const { a } = await seed()
    const token = await tokenFor(client, ADMIN_A)

    const saved = await client
      .put('/company/document-texts')
      .bearerToken(token)
      .json({
        texts: [
          {
            documentType: 'invoice',
            key: 'payment_terms',
            locale: 'es',
            content: 'Pago a 15 días',
          },
          { documentType: 'contract', key: 'warranty', locale: 'en', content: '1 year' },
        ],
      })
    saved.assertStatus(200)
    assert.lengthOf(saved.body().data, 2)

    const updated = await client
      .put('/company/document-texts')
      .bearerToken(token)
      .json({
        texts: [
          {
            documentType: 'invoice',
            key: 'payment_terms',
            locale: 'es',
            content: 'Pago a 30 días',
          },
          { documentType: 'contract', key: 'warranty', locale: 'en', content: '' },
        ],
      })
    updated.assertStatus(200)
    assert.deepEqual(
      updated.body().data.map((t: any) => t.content),
      ['Pago a 30 días']
    )
    assert.lengthOf(await CompanyDocumentText.query().where('company_id', a.id), 1)
  })

  test('aislamiento: un admin no ve ni edita los textos de otra empresa', async ({
    client,
    assert,
  }) => {
    const { b } = await seed()
    const token = await tokenFor(client, ADMIN_A)

    const own = await client.get('/company/document-texts').bearerToken(token)
    own.assertStatus(200)
    assert.lengthOf(own.body().data, 0)

    // Aunque mande un companyId en el cuerpo, se ignora (VineJS lo descarta)
    await client
      .put('/company/document-texts')
      .bearerToken(token)
      .json({
        companyId: b.id,
        texts: [{ documentType: 'invoice', key: 'footer', locale: 'en', content: 'hacked' }],
      })
    const bFooter = await CompanyDocumentText.query()
      .where('company_id', b.id)
      .where('key', 'footer')
      .firstOrFail()
    assert.equal(bFooter.content, 'Blue secret footer')

    // Las rutas del superadmin le devuelven 403
    ;(await client.get(`/admin/companies/${b.id}/document-texts`).bearerToken(token)).assertStatus(
      403
    )
    ;(
      await client
        .put(`/admin/companies/${b.id}/document-texts`)
        .bearerToken(token)
        .json({ texts: [] })
    ).assertStatus(403)
  })

  test('el superadmin lee y edita los textos de cualquier empresa', async ({ client, assert }) => {
    const { b } = await seed()
    const token = await tokenFor(client, SUPER)

    const list = await client.get(`/admin/companies/${b.id}/document-texts`).bearerToken(token)
    list.assertStatus(200)
    assert.equal(list.body().data[0].content, 'Blue secret footer')

    const res = await client
      .put(`/admin/companies/${b.id}/document-texts`)
      .bearerToken(token)
      .json({ texts: [{ documentType: 'invoice', key: 'footer', locale: 'en', content: 'New' }] })
    res.assertStatus(200)
    assert.equal(res.body().data[0].content, 'New')

    // y no puede usar las rutas de empresa (no tiene empresa)
    ;(await client.get('/company/document-texts').bearerToken(token)).assertStatus(403)
  })

  test('validación: tipo, clave, idioma y longitud', async ({ client, assert }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)

    const res = await client
      .put('/company/document-texts')
      .bearerToken(token)
      .json({
        texts: [
          { documentType: 'receipt', key: 'footer', locale: 'en', content: 'x' },
          { documentType: 'invoice', key: 'nope', locale: 'fr', content: 'x' },
          { documentType: 'invoice', key: 'notes', locale: 'en', content: 'x'.repeat(5001) },
        ],
      })
    res.assertStatus(422)
    const fields = res.body().errors.map((e: any) => e.field)
    assert.includeMembers(fields, [
      'texts.0.documentType',
      'texts.1.key',
      'texts.1.locale',
      'texts.2.content',
    ])

    ;(await client.put('/company/document-texts').bearerToken(token).json({})).assertStatus(422)
  })

  test('sin token devuelve 401', async ({ client }) => {
    ;(await client.get('/company/document-texts')).assertStatus(401)
  })
})
