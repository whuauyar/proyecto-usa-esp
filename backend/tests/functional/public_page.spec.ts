import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import mail from '@adonisjs/mail/services/main'
import limiter from '@adonisjs/limiter/services/main'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import ContactRequest from '#models/contact_request'
import Estimate from '#models/estimate'
import NewContactNotification from '#mails/new_contact_notification'
import { DateTime } from 'luxon'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }

const CONTACT = {
  name: 'Jane Visitor',
  email: 'jane@example.com',
  phone: '(401) 555-0101',
  message: 'Hola, vi sus trabajos y quiero una cotización',
  interest: 'Interior',
  locale: 'es',
}

async function seed() {
  const a = await Company.create({
    name: 'Acme Painting',
    slug: 'acme',
    primaryColor: '#1F5C99',
    email: 'office@acme.test',
    notificationEmail: 'leads@acme.test',
    defaultLocale: 'es', // el aviso por correo se comprueba en español
    phone: '401-000-0000',
    whatsappNumber: '401-000-0000',
  })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })

  // Datos privados de A: cliente, obra con dirección, presupuesto con importe
  const customer = await Customer.create({ companyId: a.id, name: 'Secret Customer Inc', address: '1 Private St' })
  const job = await Job.create({
    companyId: a.id,
    customerId: customer.id,
    name: 'Kitchen repaint',
    address: '99 Hidden Road',
    description: 'internal notes',
  })
  await Estimate.create({
    companyId: a.id,
    customerId: customer.id,
    jobId: job.id,
    number: 7,
    issueDate: DateTime.fromISO('2026-11-01'),
    status: 'approved',
    total: 12345.67,
    subtotal: 12345.67,
  })
  await drive.use().put('companies/a/p1.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]))
  await drive.use().put('companies/a/p2.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]))
  const publicPhoto = await JobPhoto.create({
    companyId: a.id,
    jobId: job.id,
    path: 'companies/a/p1.jpg',
    isPublic: true,
    position: 1,
  })
  const privatePhoto = await JobPhoto.create({
    companyId: a.id,
    jobId: job.id,
    path: 'companies/a/p2.jpg',
    isPublic: false,
    position: 2,
  })
  return { a, b, job, publicPhoto, privatePhoto }
}

test.group('Página pública de la empresa', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    mail.fake()
    return () => {
      mail.restore()
      drive.restore('fs')
    }
  })
  group.each.setup(() => limiter.clear(['memory']))

  test('solo expone datos públicos (nada de clientes, importes ni direcciones)', async ({
    client,
    assert,
  }) => {
    await seed()
    const company = await client.get('/public/companies/acme')
    company.assertStatus(200)
    const data = company.body().data
    assert.equal(data.name, 'Acme Painting')
    assert.notProperty(data, 'id')
    assert.notProperty(data, 'notificationEmail')
    assert.notProperty(data, 'isActive')

    const photos = await client.get('/public/companies/acme/photos')
    photos.assertStatus(200)
    const raw = JSON.stringify(photos.body())
    for (const secret of ['Secret Customer', 'Private St', 'Hidden Road', 'internal notes', '12345', 'leads@acme.test']) {
      assert.notInclude(raw, secret)
    }
    assert.notInclude(JSON.stringify(company.body()), 'leads@acme.test')
  })

  test('las fotos no públicas no aparecen ni se pueden descargar', async ({ client, assert }) => {
    const { publicPhoto, privatePhoto } = await seed()
    const photos = (await client.get('/public/companies/acme/photos')).body().data
    const ids = photos.flatMap((j: any) => j.photos.map((p: any) => p.id))
    assert.deepEqual(ids, [publicPhoto.id])

    const ok = await client.get(`/public/photos/${publicPhoto.id}`)
    ok.assertStatus(200)
    ok.assertHeader('content-type', 'image/jpeg')
    ;(await client.get(`/public/photos/${privatePhoto.id}`)).assertStatus(404)
  })

  test('una empresa inactiva o inexistente da 404 (página, fotos, contacto y archivos)', async ({
    client,
  }) => {
    const { a, publicPhoto } = await seed()
    a.isActive = false
    await a.save()
    ;(await client.get('/public/companies/acme')).assertStatus(404)
    ;(await client.get('/public/companies/acme/photos')).assertStatus(404)
    ;(await client.post('/public/companies/acme/contact').json(CONTACT)).assertStatus(404)
    ;(await client.get(`/public/photos/${publicPhoto.id}`)).assertStatus(404)
    ;(await client.get('/public/companies/does-not-exist')).assertStatus(404)
  })

  test('un contacto válido guarda el lead y encola el aviso por correo', async ({ client, assert }) => {
    const { a } = await seed()
    const fake = mail.fake()
    const res = await client.post('/public/companies/acme/contact').json(CONTACT)
    res.assertStatus(201)

    const leads = await ContactRequest.query().where('company_id', a.id)
    assert.lengthOf(leads, 1)
    assert.equal(leads[0].status, 'new')
    assert.equal(leads[0].email, CONTACT.email)
    assert.lengthOf(leads[0].ipHash ?? '', 64)

    fake.mails.assertSent(
      NewContactNotification,
      (m) =>
        m.message.hasTo('leads@acme.test') &&
        String(m.message.toJSON().message.subject).includes('[Acme Painting] Nuevo mensaje: Interior')
    )
  })

  test('datos inválidos dan 422 y no guardan nada', async ({ client, assert }) => {
    await seed()
    const res = await client
      .post('/public/companies/acme/contact')
      .json({ name: 'J', email: 'nope', message: '' })
    res.assertStatus(422)
    assert.lengthOf(await ContactRequest.all(), 0)
  })

  test('honeypot: un bot recibe 201 pero no se guarda ni se avisa', async ({ client, assert }) => {
    await seed()
    const fake = mail.fake()
    const res = await client
      .post('/public/companies/acme/contact')
      .json({ ...CONTACT, website: 'http://spam.example' })
    res.assertStatus(201)
    assert.lengthOf(await ContactRequest.all(), 0)
    fake.mails.assertNoneSent()
  })

  test('límite: el sexto envío en una hora desde la misma IP da 429', async ({ client, assert }) => {
    await seed()
    for (let i = 0; i < 5; i++) {
      ;(await client.post('/public/companies/acme/contact').json(CONTACT)).assertStatus(201)
    }
    const blocked = await client.post('/public/companies/acme/contact').json(CONTACT)
    blocked.assertStatus(429)
    assert.equal(blocked.body().errors[0].code, 'E_TOO_MANY_REQUESTS')
    assert.lengthOf(await ContactRequest.all(), 5)
  })

  test('aislamiento de contactos entre empresas y cambio de estado', async ({ client, assert }) => {
    const { a, b } = await seed()
    const leadA = await ContactRequest.create({ ...CONTACT, companyId: a.id, status: 'new' })
    await ContactRequest.create({ ...CONTACT, name: 'Lead B', companyId: b.id, status: 'new' })

    const tokenB = (await client.post('/auth/login').json(ADMIN_B)).body().data.token
    const listB = (await client.get('/contacts').bearerToken(tokenB)).body().data
    assert.deepEqual(
      listB.map((c: any) => c.name),
      ['Lead B']
    )
    ;(await client.post(`/contacts/${leadA.id}/status`).bearerToken(tokenB).json({ status: 'closed' })).assertStatus(404)

    const tokenA = (await client.post('/auth/login').json(ADMIN_A)).body().data.token
    const summary = (await client.get('/company/summary').bearerToken(tokenA)).body().data
    assert.equal(summary.newContacts, 1)
    const changed = await client
      .post(`/contacts/${leadA.id}/status`)
      .bearerToken(tokenA)
      .json({ status: 'contacted' })
    changed.assertStatus(200)
    assert.equal(changed.body().data.status, 'contacted')
  })

  test('el admin cambia el correo de avisos y puede mover una foto a otra obra suya', async ({
    client,
    assert,
  }) => {
    const { a, b, publicPhoto } = await seed()
    const tokenA = (await client.post('/auth/login').json(ADMIN_A)).body().data.token
    const settings = await client
      .patch('/company/settings')
      .bearerToken(tokenA)
      .json({ notificationEmail: 'nuevo@acme.test' })
    settings.assertStatus(200)
    await a.refresh()
    assert.equal(a.notificationEmail, 'nuevo@acme.test')

    const portfolio = await Job.create({ companyId: a.id, customerId: null, name: 'Portafolio general' })
    const moved = await client
      .patch(`/jobs/${publicPhoto.jobId}/photos/${publicPhoto.id}`)
      .bearerToken(tokenA)
      .json({ jobId: portfolio.id })
    moved.assertStatus(200)
    assert.equal(moved.body().data.jobId, portfolio.id)

    // No se puede mover a una obra de otra empresa
    const bJob = await Job.create({ companyId: b.id, customerId: null, name: 'B job' })
    const denied = await client
      .patch(`/jobs/${portfolio.id}/photos/${publicPhoto.id}`)
      .bearerToken(tokenA)
      .json({ jobId: bJob.id })
    denied.assertStatus(422)
  })
})
