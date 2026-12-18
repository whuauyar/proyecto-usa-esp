import { test } from '@japa/runner'
import sharp from 'sharp'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import ace from '@adonisjs/core/services/ace'
import Company from '#models/company'
import User from '#models/user'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import { variantKey } from '#services/image_variants'

const ADMIN = { email: 'a@acme.test', password: 'Secret12345!' }

const jpeg = (width: number, height: number, color = '#3366aa') =>
  sharp({ create: { width, height, channels: 3, background: color } })
    .jpeg({ quality: 95 })
    .toBuffer()

async function seed() {
  const company = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN, fullName: 'A', role: 'company_admin', companyId: company.id })
  const job = await Job.create({ companyId: company.id, name: 'Kitchen' })
  return { company, job }
}

const login = async (client: any) =>
  (await client.post('/auth/login').json(ADMIN)).body().data.token as string

const width = async (bytes: Uint8Array) => (await sharp(Buffer.from(bytes)).metadata()).width

/** Foto "antigua": solo el original, sin variantes */
async function legacyPhoto(company: Company, job: Job, w = 1600, h = 1000) {
  const path = `companies/${company.id}/jobs/${job.id}/photo-legacy-${w}.jpg`
  await drive.use().put(path, await jpeg(w, h))
  return JobPhoto.create({
    companyId: company.id,
    jobId: job.id,
    path,
    isPublic: true,
    position: 1,
  })
}

test.group('Fotos: versiones reducidas (WebP)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    ace.ui.switchMode('raw')
    return () => {
      ace.ui.switchMode('normal')
      drive.restore('fs')
    }
  })

  test('al subir se crean las variantes 640/1920 y se sirven con ?size', async ({
    client,
    assert,
  }) => {
    const { job } = await seed()
    const token = await login(client)
    const res = await client
      .post(`/jobs/${job.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg(2400, 1600), { filename: 'big.jpg' })
      .field('isPublic', 'true')
    res.assertStatus(201)
    const photo = await JobPhoto.findOrFail(res.body().data.id)
    assert.isTrue(photo.hasVariants)

    const sm = await drive.use().getBytes(variantKey(photo.path, 'sm'))
    const lg = await drive.use().getBytes(variantKey(photo.path, 'lg'))
    assert.equal(await width(sm), 640)
    // El original ya quedó en 2000 px: la grande no se agranda
    assert.equal(await width(lg), 1920)

    const small = await client.get(`/public/photos/${photo.id}?size=sm`)
    small.assertStatus(200)
    assert.equal(small.header('content-type'), 'image/webp')
    const full = await client.get(`/public/photos/${photo.id}`)
    assert.isAbove(Number(full.header('content-length')), Number(small.header('content-length')))
  })

  test('las verticales quedan en 1280 px de alto en la variante grande', async ({
    client,
    assert,
  }) => {
    const { job } = await seed()
    const token = await login(client)
    const res = await client
      .post(`/jobs/${job.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg(1500, 2000), { filename: 'tall.jpg' })
    const photo = await JobPhoto.findOrFail(res.body().data.id)
    const lg = await sharp(
      Buffer.from(await drive.use().getBytes(variantKey(photo.path, 'lg')))
    ).metadata()
    assert.equal(lg.height, 1280)
    assert.equal(lg.width, 960)
  })

  test('no agranda fotos pequeñas', async ({ client, assert }) => {
    const { job } = await seed()
    const token = await login(client)
    const res = await client
      .post(`/jobs/${job.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg(500, 300), { filename: 'small.jpg' })
    const photo = await JobPhoto.findOrFail(res.body().data.id)
    assert.equal(await width(await drive.use().getBytes(variantKey(photo.path, 'sm'))), 500)
    assert.equal(await width(await drive.use().getBytes(variantKey(photo.path, 'lg'))), 500)
  })

  test('reemplazar y borrar quitan también las variantes', async ({ client, assert }) => {
    const { job } = await seed()
    const token = await login(client)
    const res = await client
      .post(`/jobs/${job.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg(1200, 800), { filename: 'a.jpg' })
    const id = res.body().data.id
    const first = (await JobPhoto.findOrFail(id)).path

    const replaced = await client
      .post(`/jobs/${job.id}/photos/${id}/replace`)
      .bearerToken(token)
      .file('photo', await jpeg(1200, 800, '#aa3333'), { filename: 'b.jpg' })
    replaced.assertStatus(200)
    const second = (await JobPhoto.findOrFail(id)).path
    assert.isFalse(await drive.use().exists(variantKey(first, 'sm')))
    assert.isFalse(await drive.use().exists(variantKey(first, 'lg')))
    assert.isTrue(await drive.use().exists(variantKey(second, 'lg')))

    ;(await client.delete(`/jobs/${job.id}/photos/${id}`).bearerToken(token)).assertStatus(200)
    assert.isFalse(await drive.use().exists(second))
    assert.isFalse(await drive.use().exists(variantKey(second, 'sm')))
    assert.isFalse(await drive.use().exists(variantKey(second, 'lg')))
  })

  test('sin variantes, la página pública usa el original (fallback)', async ({
    client,
    assert,
  }) => {
    const { company, job } = await seed()
    const photo = await legacyPhoto(company, job)

    const gallery = await client.get('/public/companies/acme/photos')
    const p = gallery.body().data[0].photos[0]
    assert.equal(p.thumbUrl, p.url)
    assert.equal(p.largeUrl, p.url)

    // ?size sin variantes → el original
    const res = await client.get(`/public/photos/${photo.id}?size=sm`)
    res.assertStatus(200)
    assert.equal(res.header('content-type'), 'image/jpeg')

    // Marcada con variantes pero el archivo falta → también el original
    photo.hasVariants = true
    await photo.save()
    const missing = await client.get(`/public/photos/${photo.id}?size=lg`)
    missing.assertStatus(200)
    assert.equal(missing.header('content-type'), 'image/jpeg')
  })

  test('el comando genera las variantes de las fotos existentes y es idempotente', async ({
    client,
    assert,
  }) => {
    const { company, job } = await seed()
    const photo = await legacyPhoto(company, job, 2000, 1200)

    const first = await ace.exec('images:generate-variants', [])
    first.assertSucceeded()
    first.assertLogMatches(/1 fotos procesadas/)
    await photo.refresh()
    assert.isTrue(photo.hasVariants)
    assert.equal(await width(await drive.use().getBytes(variantKey(photo.path, 'sm'))), 640)

    const second = await ace.exec('images:generate-variants', [])
    second.assertSucceeded()
    second.assertLogMatches(/0 fotos procesadas/)

    const gallery = await client.get('/public/companies/acme/photos')
    const p = gallery.body().data[0].photos[0]
    assert.equal(p.thumbUrl, `${p.url}?size=sm`)
    assert.equal(p.largeUrl, `${p.url}?size=lg`)
  })
})
