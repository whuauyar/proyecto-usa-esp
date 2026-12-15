import { test } from '@japa/runner'
import sharp from 'sharp'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import Company from '#models/company'
import User from '#models/user'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import { heicSupported } from '#services/image_processing'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret12345!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret12345!' }

const jpeg = (color: string, width = 40, height = 30) =>
  sharp({ create: { width, height, channels: 3, background: color } })
    .jpeg()
    .toBuffer()

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  const job = await Job.create({ companyId: a.id, name: 'Kitchen' })
  const jobB = await Job.create({ companyId: b.id, name: 'Blue job' })
  return { a, b, job, jobB }
}

const login = async (client: any, who: typeof ADMIN_A) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

const upload = async (
  client: any,
  token: string,
  jobId: number,
  buffer: Buffer,
  fields: Record<string, string> = {},
  filename = 'p.jpg'
) => {
  let req = client
    .post(`/jobs/${jobId}/photos`)
    .bearerToken(token)
    .file('photo', buffer, { filename })
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v)
  return req
}

const order = async (jobId: number) =>
  (await JobPhoto.query().where('job_id', jobId).orderBy('position')).map((p) => p.id)

test.group('Fotos: subir, insertar, reordenar, reemplazar y borrar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    return () => drive.restore('fs')
  })

  test('subida múltiple, inserción en una posición y reordenar', async ({ client, assert }) => {
    const { job } = await seed()
    const token = await login(client, ADMIN_A)
    const ids: number[] = []
    for (const color of ['#ff0000', '#00ff00', '#0000ff']) {
      const res = await upload(client, token, job.id, await jpeg(color))
      res.assertStatus(201)
      ids.push(res.body().data.id)
    }
    assert.deepEqual(await order(job.id), ids)

    // Insertar en la posición 2: queda segunda y las demás se desplazan
    const inserted = (
      await upload(client, token, job.id, await jpeg('#ffff00'), { position: '2' })
    ).body().data
    assert.equal(inserted.position, 2)
    assert.deepEqual(await order(job.id), [ids[0], inserted.id, ids[1], ids[2]])

    const reordered = await client
      .post(`/jobs/${job.id}/photos/reorder`)
      .bearerToken(token)
      .json({ ids: [ids[2], ids[0]] })
    reordered.assertStatus(200)
    assert.deepEqual(await order(job.id), [ids[2], ids[0], inserted.id, ids[1]])
    assert.deepEqual(
      reordered.body().data.map((p: any) => p.position),
      [1, 2, 3, 4]
    )
  })

  test('la foto se gira, se reduce a 2000 px y pierde los metadatos (GPS)', async ({
    client,
    assert,
  }) => {
    const { job } = await seed()
    const token = await login(client, ADMIN_A)
    const big = await sharp({
      create: { width: 3000, height: 1200, channels: 3, background: '#888' },
    })
      .withMetadata({ exif: { IFD0: { Make: 'TestCam' }, IFD3: { GPSLatitudeRef: 'N' } } })
      .jpeg()
      .toBuffer()
    assert.isDefined((await sharp(big).metadata()).exif)
    const res = await upload(client, token, job.id, big)
    res.assertStatus(201)
    const photo = await JobPhoto.findOrFail(res.body().data.id)
    const stored = Buffer.from(await drive.use().getBytes(photo.path))
    const meta = await sharp(stored).metadata()
    assert.equal(meta.width, 2000)
    assert.equal(meta.height, 800)
    assert.isUndefined(meta.exif)
  })

  test('reemplazar conserva id, posición, pie y pública, y borra el archivo anterior', async ({
    client,
    assert,
  }) => {
    const { job } = await seed()
    const token = await login(client, ADMIN_A)
    await upload(client, token, job.id, await jpeg('#111'))
    const created = (
      await upload(client, token, job.id, await jpeg('#222'), {
        caption: 'Before',
        captionEs: 'Antes',
        isPublic: 'true',
      })
    ).body().data
    const before = await JobPhoto.findOrFail(created.id)
    const oldPath = before.path
    assert.isTrue(await drive.use().exists(oldPath))

    const res = await client
      .post(`/jobs/${job.id}/photos/${created.id}/replace`)
      .bearerToken(token)
      .file('photo', await jpeg('#333'), { filename: 'new.jpg' })
    res.assertStatus(200)
    const after = await JobPhoto.findOrFail(created.id)
    assert.equal(after.position, 2)
    assert.equal(after.caption, 'Before')
    assert.equal(after.captionEs, 'Antes')
    assert.isTrue(after.isPublic)
    assert.notEqual(after.path, oldPath)
    assert.isFalse(await drive.use().exists(oldPath))
    assert.isTrue(await drive.use().exists(after.path))
  })

  test('borrado múltiple: filas y archivos', async ({ client, assert }) => {
    const { job } = await seed()
    const token = await login(client, ADMIN_A)
    const photos = []
    for (const c of ['#a00', '#0a0', '#00a'])
      photos.push((await upload(client, token, job.id, await jpeg(c))).body().data)
    const paths = await Promise.all(photos.map(async (p) => (await JobPhoto.findOrFail(p.id)).path))

    const res = await client
      .post('/photos/delete')
      .bearerToken(token)
      .json({ photoIds: [photos[0].id, photos[2].id] })
    res.assertStatus(200)
    assert.equal(res.body().data.deleted, 2)
    assert.deepEqual(await order(job.id), [photos[1].id])
    assert.isFalse(await drive.use().exists(paths[0]))
    assert.isTrue(await drive.use().exists(paths[1]))
    assert.isFalse(await drive.use().exists(paths[2]))
  })

  test('portada de la obra: solo una foto de esa obra', async ({ client, assert }) => {
    const { job, jobB } = await seed()
    const token = await login(client, ADMIN_A)
    const p = (await upload(client, token, job.id, await jpeg('#456'))).body().data
    const ok = await client.patch(`/jobs/${job.id}`).bearerToken(token).json({ coverPhotoId: p.id })
    ok.assertStatus(200)
    assert.equal(ok.body().data.coverPhotoId, p.id)
    const otherJob = await Job.create({ companyId: job.companyId, name: 'Other' })
    ;(
      await client.patch(`/jobs/${otherJob.id}`).bearerToken(token).json({ coverPhotoId: p.id })
    ).assertStatus(422)
    void jobB
  })

  test('aislamiento entre empresas', async ({ client, assert }) => {
    const { job, jobB } = await seed()
    const tokenA = await login(client, ADMIN_A)
    const tokenB = await login(client, ADMIN_B)
    const p = (await upload(client, tokenA, job.id, await jpeg('#789'))).body().data

    ;(await upload(client, tokenB, job.id, await jpeg('#000'))).assertStatus(404)
    ;(
      await client
        .post(`/jobs/${job.id}/photos/${p.id}/replace`)
        .bearerToken(tokenB)
        .file('photo', await jpeg('#000'), { filename: 'x.jpg' })
    ).assertStatus(404)
    ;(
      await client
        .post(`/jobs/${job.id}/photos/reorder`)
        .bearerToken(tokenB)
        .json({ ids: [p.id] })
    ).assertStatus(404)
    ;(
      await client
        .post(`/jobs/${jobB.id}/photos/reorder`)
        .bearerToken(tokenB)
        .json({ ids: [p.id] })
    ).assertStatus(422)
    ;(
      await client
        .post('/photos/delete')
        .bearerToken(tokenB)
        .json({ photoIds: [p.id] })
    ).assertStatus(422)
    assert.isNotNull(await JobPhoto.find(p.id))
  })

  test('HEIC: se convierte si el servidor puede; si no, se rechaza con un mensaje claro', async ({
    client,
    assert,
  }) => {
    const { job } = await seed()
    const token = await login(client, ADMIN_A)
    // Cabecera ISO-BMFF de un HEIC (no decodificable sin libheif con HEVC)
    const heic = Buffer.concat([
      Buffer.from([0, 0, 0, 0x18]),
      Buffer.from('ftypheic'),
      Buffer.alloc(200),
    ])
    const res = await upload(client, token, job.id, heic, {}, 'IMG_0001.HEIC')
    if (heicSupported()) {
      // Con soporte real el archivo de prueba no es una foto válida
      assert.oneOf(res.status(), [201, 422])
    } else {
      res.assertStatus(422)
      assert.equal(res.body().errors[0].rule, 'heicUnsupported')
      assert.match(res.body().errors[0].message, /HEIC/)
    }
    // Un archivo que no es una imagen
    const fake = await upload(
      client,
      token,
      job.id,
      Buffer.from('<html>no</html>'.padEnd(100)),
      {},
      'x.jpg'
    )
    fake.assertStatus(422)
  })
})
