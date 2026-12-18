import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import limiter from '@adonisjs/limiter/services/main'
import Company from '#models/company'
import User from '#models/user'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import PortfolioCategory from '#models/portfolio_category'
import Rating from '#models/rating'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  const interior = await PortfolioCategory.create({ companyId: a.id, nameEs: 'Interior', nameEn: 'Interior', slug: 'interior', position: 0 })
  const exterior = await PortfolioCategory.create({ companyId: a.id, nameEs: 'Exterior', nameEn: 'Exterior', slug: 'exterior', position: 1 })
  const catB = await PortfolioCategory.create({ companyId: b.id, nameEs: 'B', nameEn: 'B', slug: 'b', position: 0 })

  const jobs: Job[] = []
  for (let i = 1; i <= 5; i++) {
    const job = await Job.create({ companyId: a.id, name: `Obra ${i}`, categoryId: interior.id })
    await JobPhoto.create({ companyId: a.id, jobId: job.id, path: `a/${i}.jpg`, isPublic: true, position: 1 })
    jobs.push(job)
  }
  // Obra sin fotos públicas: no se puede calificar
  const hiddenJob = await Job.create({ companyId: a.id, name: 'Privada' })
  await JobPhoto.create({ companyId: a.id, jobId: hiddenJob.id, path: 'a/h.jpg', isPublic: false, position: 1 })
  const jobB = await Job.create({ companyId: b.id, name: 'Obra B' })
  const photoB = await JobPhoto.create({ companyId: b.id, jobId: jobB.id, path: 'b/1.jpg', isPublic: true, position: 1 })
  return { a, b, interior, exterior, catB, jobs, hiddenJob, jobB, photoB }
}

const login = async (client: any, who: typeof ADMIN_A) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

const rate = (client: any, jobId: number, body: object, ip = '10.0.0.1') =>
  client.post(`/public/companies/acme/jobs/${jobId}/ratings`).header('x-forwarded-for', ip).json(body)

test.group('Portafolio: categorías y calificaciones', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    return () => drive.restore('fs')
  })
  group.each.setup(() => limiter.clear(['memory']))

  test('categorías: CRUD, orden y aislamiento entre empresas', async ({ client, assert }) => {
    const { interior, exterior, catB } = await seed()
    const tokenA = await login(client, ADMIN_A)
    const tokenB = await login(client, ADMIN_B)

    const created = await client.post('/portfolio/categories').bearerToken(tokenA).json({ nameEs: 'Puertas y molduras', nameEn: 'Doors & trim' })
    created.assertStatus(201)
    assert.equal(created.body().data.slug, 'doors-and-trim')
    assert.equal(created.body().data.position, 2)

    const list = (await client.get('/portfolio/categories').bearerToken(tokenB)).body().data
    assert.deepEqual(list.map((c: any) => c.id), [catB.id])

    ;(await client.patch(`/portfolio/categories/${interior.id}`).bearerToken(tokenB).json({ nameEs: 'X' })).assertStatus(404)
    ;(await client.delete(`/portfolio/categories/${interior.id}`).bearerToken(tokenB)).assertStatus(404)
    // No se puede ordenar con categorías de otra empresa
    ;(await client.post('/portfolio/categories/reorder').bearerToken(tokenA).json({ ids: [catB.id] })).assertStatus(422)

    const reordered = await client.post('/portfolio/categories/reorder').bearerToken(tokenA).json({ ids: [exterior.id, interior.id, created.body().data.id] })
    assert.deepEqual(reordered.body().data.map((c: any) => c.slug), ['exterior', 'interior', 'doors-and-trim'])

    ;(await client.patch(`/portfolio/categories/${exterior.id}`).bearerToken(tokenA).json({ isActive: false })).assertStatus(200)
    const pub = (await client.get('/public/companies/acme/photos')).body()
    assert.deepEqual(pub.categories.map((c: any) => c.slug), ['interior', 'doors-and-trim'])
  })

  test('asignación masiva de fotos y categoría efectiva en la página pública', async ({ client, assert }) => {
    const { jobs, exterior, catB, photoB } = await seed()
    const tokenA = await login(client, ADMIN_A)
    const photos = (await client.get('/portfolio/photos').bearerToken(tokenA)).body().data
    assert.lengthOf(photos, 6)
    const [p1, p2] = photos

    const bulk = await client.post('/portfolio/photos/bulk').bearerToken(tokenA).json({ photoIds: [p1.id, p2.id], categoryId: exterior.id, jobId: jobs[4].id })
    bulk.assertStatus(200)
    assert.equal(bulk.body().data.updated, 2)

    // Otra empresa: ni sus fotos ni sus categorías
    ;(await client.post('/portfolio/photos/bulk').bearerToken(tokenA).json({ photoIds: [photoB.id], categoryId: exterior.id })).assertStatus(422)
    ;(await client.post('/portfolio/photos/bulk').bearerToken(tokenA).json({ photoIds: [p1.id], categoryId: catB.id })).assertStatus(422)

    const pub = (await client.get('/public/companies/acme/photos')).body()
    const job5 = pub.data.find((j: any) => j.id === jobs[4].id)
    assert.lengthOf(job5.photos, 3)
    assert.equal(job5.photos.filter((p: any) => p.categoryId === exterior.id).length, 2)
    assert.isUndefined(pub.data.find((j: any) => j.id === jobs[0].id))
  })

  test('obra sin categoría usa la de su tipo de trabajo (no cae en "Otros trabajos")', async ({ assert, client }) => {
    const { a, interior, exterior } = await seed()
    const inside = await Job.create({ companyId: a.id, name: 'Apartamentos – Interior', workType: 'interior' })
    await JobPhoto.create({ companyId: a.id, jobId: inside.id, path: 'a/in.jpg', isPublic: true, position: 1 })
    // Foto con categoría propia: manda la de la foto
    await JobPhoto.create({ companyId: a.id, jobId: inside.id, path: 'a/in2.jpg', isPublic: true, position: 2, categoryId: exterior.id })
    const other = await Job.create({ companyId: a.id, name: 'Varios', workType: 'other' })
    await JobPhoto.create({ companyId: a.id, jobId: other.id, path: 'a/o.jpg', isPublic: true, position: 1 })

    const pub = (await client.get('/public/companies/acme/photos')).body()
    const pubInside = pub.data.find((j: any) => j.id === inside.id)
    assert.equal(pubInside.categoryId, interior.id)
    assert.deepEqual(pubInside.photos.map((p: any) => p.categoryId).sort(), [interior.id, exterior.id].sort())
    // Tipo "other" sin categoría con ese slug: sigue sin categoría
    assert.isNull(pub.data.find((j: any) => j.id === other.id).categoryId)

    // Categoría del tipo oculta: no se muestra
    await interior.merge({ isActive: false }).save()
    const pub2 = (await client.get('/public/companies/acme/photos')).body()
    assert.isNull(pub2.data.find((j: any) => j.id === inside.id).categoryId)
  })

  test('calificación pública: validación, honeypot, obra no visible y duplicado por IP', async ({ client, assert }) => {
    const { jobs, hiddenJob, jobB } = await seed()
    ;(await rate(client, jobs[0].id, { stars: 6 })).assertStatus(422)
    ;(await rate(client, jobs[0].id, { stars: 4, comment: 'x'.repeat(501) })).assertStatus(422)
    ;(await rate(client, hiddenJob.id, { stars: 5 })).assertStatus(404)
    ;(await rate(client, jobB.id, { stars: 5 })).assertStatus(404)

    const trap = await rate(client, jobs[1].id, { stars: 5, website: 'http://spam' }, '10.0.0.9')
    trap.assertStatus(201)
    assert.equal((await Rating.query().where('job_id', jobs[1].id)).length, 0)

    const ok = await rate(client, jobs[0].id, { stars: 4, comment: '  Muy buen trabajo  ', authorName: 'Ana' })
    ok.assertStatus(201)
    assert.equal(ok.body().status, 'pending')
    const saved = await Rating.query().where('job_id', jobs[0].id).firstOrFail()
    assert.equal(saved.status, 'pending')
    assert.equal(saved.comment, 'Muy buen trabajo')
    assert.notInclude(saved.ipHash, '10.0.0.1')

    const dup = await rate(client, jobs[0].id, { stars: 1 })
    dup.assertStatus(409)
    assert.equal(dup.body().errors[0].code, 'E_ALREADY_RATED')
    // Otra IP sí puede calificar la misma obra
    ;(await rate(client, jobs[0].id, { stars: 2 }, '10.0.0.2')).assertStatus(201)
  })

  test('límite: 3 calificaciones por día por IP', async ({ client, assert }) => {
    const { jobs } = await seed()
    for (const job of jobs.slice(0, 3)) (await rate(client, job.id, { stars: 5 })).assertStatus(201)
    const fourth = await rate(client, jobs[3].id, { stars: 5 })
    fourth.assertStatus(429)
    assert.equal(fourth.body().errors[0].code, 'E_TOO_MANY_REQUESTS')
  })

  test('solo las aprobadas cuentan en el promedio; aprobación automática opcional', async ({ client, assert }) => {
    const { a, jobs } = await seed()
    await rate(client, jobs[0].id, { stars: 5 }, '10.0.0.1')
    await rate(client, jobs[0].id, { stars: 2 }, '10.0.0.2')
    let pub = (await client.get('/public/companies/acme/photos')).body()
    assert.deepEqual(pub.data.find((j: any) => j.id === jobs[0].id).rating, { average: 0, count: 0 })

    const tokenA = await login(client, ADMIN_A)
    const pending = (await client.get('/ratings?status=pending').bearerToken(tokenA)).body().data
    assert.lengthOf(pending, 2)
    const five = pending.find((r: any) => r.stars === 5)
    ;(await client.post(`/ratings/${five.id}/approve`).bearerToken(tokenA)).assertStatus(200)
    pub = (await client.get('/public/companies/acme/photos')).body()
    assert.deepEqual(pub.data.find((j: any) => j.id === jobs[0].id).rating, { average: 5, count: 1 })

    a.autoApproveRatings = true
    await a.save()
    const auto = await rate(client, jobs[0].id, { stars: 4 }, '10.0.0.3')
    assert.equal(auto.body().status, 'approved')
    pub = (await client.get('/public/companies/acme/photos')).body()
    assert.deepEqual(pub.data.find((j: any) => j.id === jobs[0].id).rating, { average: 4.5, count: 2 })
  })

  test('moderación: permisos, motivo obligatorio y sin edición de estrellas', async ({ client, assert }) => {
    const { jobs } = await seed()
    await rate(client, jobs[0].id, { stars: 3, comment: 'Original' })
    const rating = await Rating.query().firstOrFail()
    const tokenA = await login(client, ADMIN_A)
    const tokenB = await login(client, ADMIN_B)

    // Sin sesión, o de otra empresa: no
    ;(await client.get('/ratings')).assertStatus(401)
    ;(await client.post(`/ratings/${rating.id}/approve`).bearerToken(tokenB)).assertStatus(404)
    ;(await client.delete(`/ratings/${rating.id}`).bearerToken(tokenB)).assertStatus(404)
    assert.lengthOf((await client.get('/ratings').bearerToken(tokenB)).body().data, 0)

    // Ocultar exige motivo
    ;(await client.post(`/ratings/${rating.id}/hide`).bearerToken(tokenA).json({})).assertStatus(422)
    const hidden = await client.post(`/ratings/${rating.id}/hide`).bearerToken(tokenA).json({ reason: 'Lenguaje ofensivo' })
    hidden.assertStatus(200)
    assert.equal(hidden.body().data.moderationReason, 'Lenguaje ofensivo')

    // No existe edición: ni ruta PATCH/PUT, ni campos extra al aprobar
    ;(await client.patch(`/ratings/${rating.id}`).bearerToken(tokenA).json({ stars: 5 })).assertStatus(404)
    ;(await client.put(`/ratings/${rating.id}`).bearerToken(tokenA).json({ stars: 5 })).assertStatus(404)
    await client.post(`/ratings/${rating.id}/approve`).bearerToken(tokenA).json({ stars: 5, comment: 'Cambiado' })
    await rating.refresh()
    assert.equal(rating.stars, 3)
    assert.equal(rating.comment, 'Original')
    assert.equal(rating.status, 'approved')

    ;(await client.delete(`/ratings/${rating.id}`).bearerToken(tokenA)).assertStatus(200)
    assert.isNull(await Rating.find(rating.id))
  })

  test('eliminar una obra borra sus fotos y sus archivos', async ({ client, assert }) => {
    const { jobs } = await seed()
    const disk = drive.use()
    await disk.put('a/1.jpg', Buffer.from([0xff, 0xd8, 0xff]))
    const tokenA = await login(client, ADMIN_A)
    ;(await client.delete(`/jobs/${jobs[0].id}`).bearerToken(tokenA)).assertStatus(200)
    assert.isFalse(await disk.exists('a/1.jpg'))
    assert.equal((await JobPhoto.query().where('job_id', jobs[0].id)).length, 0)
  })
})
