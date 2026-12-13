import { test } from '@japa/runner'
import drive from '@adonisjs/drive/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import Company from '#models/company'
import User from '#models/user'

// PNG válido de 1x1 píxel
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)
const SAFE_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#1F5C99"/></svg>'
)
const EVIL_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>'
)

const SUPER = { email: 'super@test.local', password: 'Secret123!' }
const ADMIN = { email: 'admin@acme.test', password: 'Secret123!' }

async function seed() {
  const company = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  await User.create({ ...SUPER, fullName: 'Super', role: 'superadmin', companyId: null })
  await User.create({ ...ADMIN, fullName: 'Admin', role: 'company_admin', companyId: company.id })
  return company
}

async function tokenFor(client: any, creds: typeof SUPER) {
  return (await client.post('/auth/login').json(creds)).body().data.token as string
}

test.group('Logo de empresa', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    return () => drive.restore('fs')
  })

  test('el superadmin sube un PNG y se sirve con cabeceras seguras', async ({ client, assert }) => {
    const company = await seed()
    const token = await tokenFor(client, SUPER)

    const res = await client
      .post(`/admin/companies/${company.id}/logo`)
      .bearerToken(token)
      .file('logo', PNG_1PX, { filename: 'logo.png' })
    res.assertStatus(200)
    assert.match(res.body().data.logoUrl, new RegExp(`/companies/${company.id}/logo\\?v=logo-`))

    await company.refresh()
    assert.match(
      company.logoPath!,
      new RegExp(`^companies/${company.id}/logo-[0-9a-f-]{36}\\.png$`)
    )
    assert.isTrue(await drive.use().exists(company.logoPath!))

    const served = await client.get(`/companies/${company.id}/logo`)
    served.assertStatus(200)
    served.assertHeader('content-type', 'image/png')
    served.assertHeader('x-content-type-options', 'nosniff')
    assert.include(served.header('content-security-policy'), 'sandbox')
  })

  test('reemplazar el logo borra el archivo anterior; DELETE lo quita', async ({
    client,
    assert,
  }) => {
    const company = await seed()
    const token = await tokenFor(client, SUPER)
    const url = `/admin/companies/${company.id}/logo`

    await client.post(url).bearerToken(token).file('logo', PNG_1PX, { filename: 'a.png' })
    await company.refresh()
    const first = company.logoPath!

    const second = await client
      .post(url)
      .bearerToken(token)
      .file('logo', SAFE_SVG, { filename: 'b.svg' })
    second.assertStatus(200)
    await company.refresh()
    assert.notEqual(company.logoPath, first)
    assert.isFalse(await drive.use().exists(first))

    const removed = await client.delete(url).bearerToken(token)
    removed.assertStatus(200)
    assert.isNull(removed.body().data.logoUrl)
    await company.refresh()
    assert.isNull(company.logoPath)
  })

  test('rechaza archivos de más de 2 MB', async ({ client, assert }) => {
    const company = await seed()
    const token = await tokenFor(client, SUPER)
    const big = Buffer.concat([PNG_1PX, Buffer.alloc(2 * 1024 * 1024 + 10)])

    const res = await client
      .post(`/admin/companies/${company.id}/logo`)
      .bearerToken(token)
      .file('logo', big, { filename: 'big.png' })
    res.assertStatus(422)
    assert.equal(res.body().errors[0].rule, 'file.size')
  })

  test('rechaza tipos no permitidos', async ({ client, assert }) => {
    const company = await seed()
    const token = await tokenFor(client, SUPER)

    const res = await client
      .post(`/admin/companies/${company.id}/logo`)
      .bearerToken(token)
      .file('logo', Buffer.from('GIF89a'), { filename: 'logo.gif' })
    res.assertStatus(422)
    assert.equal(res.body().errors[0].rule, 'file.extname')
  })

  test('rechaza un SVG con scripts', async ({ client, assert }) => {
    const company = await seed()
    const token = await tokenFor(client, SUPER)

    const res = await client
      .post(`/admin/companies/${company.id}/logo`)
      .bearerToken(token)
      .file('logo', EVIL_SVG, { filename: 'evil.svg' })
    res.assertStatus(422)
    assert.equal(res.body().errors[0].rule, 'svgUnsafe')
    await company.refresh()
    assert.isNull(company.logoPath)
  })

  test('un company_admin recibe 403 al subir o quitar el logo', async ({ client }) => {
    const company = await seed()
    const token = await tokenFor(client, ADMIN)
    const url = `/admin/companies/${company.id}/logo`

    const up = await client
      .post(url)
      .bearerToken(token)
      .file('logo', PNG_1PX, { filename: 'a.png' })
    up.assertStatus(403)
    ;(await client.delete(url).bearerToken(token)).assertStatus(403)
  })
})
