import { test } from '@japa/runner'
import sharp from 'sharp'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import Company from '#models/company'
import User from '#models/user'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import PortfolioCategory from '#models/portfolio_category'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret12345!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret12345!' }

const jpeg = (color: string) =>
  sharp({ create: { width: 40, height: 30, channels: 3, background: color } })
    .jpeg()
    .toBuffer()

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  const interior = await PortfolioCategory.create({ companyId: a.id, nameEs: 'Interior', nameEn: 'Interior', slug: 'interior', position: 0 })
  const catB = await PortfolioCategory.create({ companyId: b.id, nameEs: 'B', nameEn: 'B', slug: 'b', position: 0 })
  return { a, b, interior, catB }
}

const login = async (client: any, who: typeof ADMIN_A) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

const upload = async (client: any, token: string, fields: Record<string, string>) => {
  let req = client.post('/portfolio/photos').bearerToken(token).file('photo', await jpeg('#336699'), { filename: 'p.jpg' })
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v)
  return req
}

test.group('Portafolio: subir fotos por categoría (sin obra)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    return () => drive.restore('fs')
  })

  test('sube a una categoría, queda pública, sin obra y con su texto', async ({ client, assert }) => {
    const { a, interior } = await seed()
    const token = await login(client, ADMIN_A)

    const res = await upload(client, token, { categoryId: String(interior.id), captionEs: 'Cocina terminada', caption: 'Finished kitchen' })
    res.assertStatus(201)
    const created = res.body().data
    assert.isNull(created.jobId)
    assert.equal(created.categoryId, interior.id)
    assert.isTrue(created.isPublic)
    const row = await JobPhoto.findOrFail(created.id)
    assert.match(row.path, new RegExp(`^companies/${a.id}/portfolio/photo-`))

    // Segunda foto va detrás
    const second = (await upload(client, token, { categoryId: String(interior.id) })).body().data
    assert.isAbove(second.position, created.position)

    // Editar el texto
    const patched = await client.patch(`/portfolio/photos/${second.id}`).bearerToken(token).json({ captionEs: 'Sala', caption: 'Living room' })
    patched.assertStatus(200)
    assert.equal(patched.body().data.captionEs, 'Sala')

    // Aparece en la lista del admin y en la página pública, sin obra ni calificación
    const list = (await client.get('/portfolio/photos').bearerToken(token)).body().data
    assert.lengthOf(list, 2)
    const pub = (await client.get('/public/companies/acme/photos')).body()
    const loose = pub.data.find((g: any) => g.id === null)
    assert.isNull(loose.name)
    assert.isNull(loose.rating)
    assert.deepEqual(loose.photos.map((p: any) => p.captionEs), ['Cocina terminada', 'Sala'])
    assert.deepEqual(loose.photos.map((p: any) => p.categoryId), [interior.id, interior.id])
  })

  test('la categoría es obligatoria y debe ser de la empresa', async ({ client }) => {
    const { catB } = await seed()
    const token = await login(client, ADMIN_A)
    ;(await upload(client, token, {})).assertStatus(422)
    ;(await upload(client, token, { categoryId: String(catB.id) })).assertStatus(422)
  })

  test('no se puede editar una foto de otra empresa', async ({ client }) => {
    const { b } = await seed()
    const jobB = await Job.create({ companyId: b.id, name: 'Obra B' })
    const photoB = await JobPhoto.create({ companyId: b.id, jobId: jobB.id, path: 'b/1.jpg', isPublic: true, position: 1 })
    const token = await login(client, ADMIN_A)
    ;(await client.patch(`/portfolio/photos/${photoB.id}`).bearerToken(token).json({ caption: 'x' })).assertStatus(404)
  })

  test('filtro "sin categoría" incluye fotos sin obra ni categoría', async ({ client, assert }) => {
    const { a } = await seed()
    const loose = await JobPhoto.create({ companyId: a.id, jobId: null, path: 'a/l.jpg', isPublic: false, position: 1 })
    const token = await login(client, ADMIN_A)
    const list = (await client.get('/portfolio/photos?uncategorized=1').bearerToken(token)).body().data
    assert.deepEqual(list.map((p: any) => p.id), [loose.id])
    // Privada: no sale en la página pública
    const pub = (await client.get('/public/companies/acme/photos')).body()
    assert.isUndefined(pub.data.find((g: any) => g.id === null))
  })
})
