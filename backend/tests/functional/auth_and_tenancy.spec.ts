import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Company from '#models/company'
import User from '#models/user'

const SUPER = { email: 'super@test.local', password: 'Secret123!' }
const ADMIN = { email: 'admin@acme.test', password: 'Secret123!' }

async function seed() {
  const company = await Company.create({
    name: 'Acme Painting',
    slug: 'acme-painting',
    primaryColor: '#1F5C99',
    industry: 'Painting',
  })
  await User.create({ ...SUPER, fullName: 'Super', role: 'superadmin', companyId: null })
  await User.create({
    ...ADMIN,
    fullName: 'Acme Admin',
    role: 'company_admin',
    companyId: company.id,
  })
  return company
}

test.group('Auth y multiempresa', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('el superadmin inicia sesión y ve /auth/me', async ({ client, assert }) => {
    await seed()
    const login = await client.post('/auth/login').json(SUPER)
    login.assertStatus(200)
    const token = login.body().data.token
    assert.isString(token)
    assert.equal(login.body().data.user.role, 'superadmin')
    assert.isNull(login.body().data.company)

    const me = await client.get('/auth/me').bearerToken(token)
    me.assertStatus(200)
    assert.equal(me.body().data.user.email, SUPER.email)
  })

  test('el company_admin inicia sesión y recibe su empresa', async ({ client, assert }) => {
    const company = await seed()
    const login = await client.post('/auth/login').json(ADMIN)
    login.assertStatus(200)
    assert.equal(login.body().data.user.role, 'company_admin')
    assert.equal(login.body().data.company.id, company.id)

    const own = await client.get('/company').bearerToken(login.body().data.token)
    own.assertStatus(200)
    assert.equal(own.body().data.slug, 'acme-painting')
  })

  test('credenciales inválidas devuelven 400 con código traducible', async ({ client, assert }) => {
    await seed()
    const res = await client
      .post('/auth/login')
      .header('x-locale', 'en')
      .json({ email: ADMIN.email, password: 'wrong-password' })
    res.assertStatus(400)
    assert.equal(res.body().errors[0].code, 'E_INVALID_CREDENTIALS')
    assert.equal(res.body().errors[0].message, 'Invalid email or password')
  })

  test('un company_admin recibe 403 en /admin/companies', async ({ client, assert }) => {
    await seed()
    const login = await client.post('/auth/login').json(ADMIN)
    const res = await client.get('/admin/companies').bearerToken(login.body().data.token)
    res.assertStatus(403)
    assert.equal(res.body().errors[0].code, 'E_FORBIDDEN')
  })

  test('el superadmin no usa rutas de empresa (403)', async ({ client }) => {
    await seed()
    const login = await client.post('/auth/login').json(SUPER)
    const res = await client.get('/company').bearerToken(login.body().data.token)
    res.assertStatus(403)
  })

  test('sin token devuelve 401', async ({ client }) => {
    const res = await client.get('/admin/companies')
    res.assertStatus(401)
  })

  test('el superadmin crea empresa y su admin; valida errores', async ({ client, assert }) => {
    await seed()
    const token = (await client.post('/auth/login').json(SUPER)).body().data.token

    const bad = await client
      .post('/admin/companies')
      .bearerToken(token)
      .json({ name: 'X', slug: 'Bad Slug', primaryColor: 'blue' })
    bad.assertStatus(422)
    const fields = bad.body().errors.map((e: any) => e.field)
    assert.includeMembers(fields, ['name', 'slug', 'primaryColor'])

    const created = await client
      .post('/admin/companies')
      .bearerToken(token)
      .json({ name: 'Blue Homes', slug: 'blue-homes', industry: 'Roofing' })
    created.assertStatus(201)
    const companyId = created.body().data.id
    assert.equal(created.body().data.primaryColor, '#1F5C99')

    const dup = await client
      .post('/admin/companies')
      .bearerToken(token)
      .json({ name: 'Otra', slug: 'blue-homes' })
    dup.assertStatus(422)

    const user = await client
      .post(`/admin/companies/${companyId}/users`)
      .bearerToken(token)
      .json({
        fullName: 'Blue Admin',
        email: 'blue@homes.test',
        password: 'Secret12345!',
        passwordConfirmation: 'Secret12345!',
      })
    user.assertStatus(201)
    assert.equal(user.body().data.user.role, 'company_admin')
    assert.equal(user.body().data.user.companyId, companyId)

    const list = await client.get(`/admin/companies/${companyId}/users`).bearerToken(token)
    list.assertStatus(200)
    assert.lengthOf(list.body().data, 1)

    const updated = await client
      .patch(`/admin/companies/${companyId}`)
      .bearerToken(token)
      .json({ primaryColor: '#AA0000', slug: 'blue-homes' })
    updated.assertStatus(200)
    assert.equal(updated.body().data.primaryColor, '#AA0000')
  })

  test('logout revoca el token', async ({ client }) => {
    await seed()
    const token = (await client.post('/auth/login').json(ADMIN)).body().data.token
    ;(await client.post('/auth/logout').bearerToken(token)).assertStatus(200)
    ;(await client.get('/auth/me').bearerToken(token)).assertStatus(401)
  })
})
