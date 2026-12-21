import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import Invoice from '#models/invoice'
import { importEstimatesFolder } from '#services/estimate_importer'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })

  // Datos de la empresa B, que A nunca debe ver
  const bCustomer = await Customer.create({ companyId: b.id, name: 'Blue Customer' })
  const bJob = await Job.create({ companyId: b.id, customerId: bCustomer.id, name: 'Blue Job' })
  const bEstimate = await Estimate.create({
    companyId: b.id,
    customerId: bCustomer.id,
    jobId: bJob.id,
    number: 1,
    issueDate: DateTime.fromISO('2026-11-01'),
    status: 'approved',
    total: 100,
    subtotal: 100,
  })
  const bInvoice = await Invoice.create({
    companyId: b.id,
    customerId: bCustomer.id,
    jobId: bJob.id,
    estimateId: bEstimate.id,
    number: 1,
    issueDate: DateTime.fromISO('2026-11-01'),
    status: 'draft',
    total: 100,
    subtotal: 100,
  })
  return { a, b, bCustomer, bJob, bEstimate, bInvoice }
}

async function tokenFor(client: any, creds: typeof ADMIN_A) {
  return (await client.post('/auth/login').json(creds)).body().data.token as string
}

/** Crea cliente + obra + presupuesto por la API como admin A */
async function createEstimate(client: any, token: string, overrides: Record<string, unknown> = {}) {
  const customer = await client
    .post('/customers')
    .bearerToken(token)
    .json({ name: 'Stand Corporation', externalCode: '1.001' })
  const job = await client
    .post('/jobs')
    .bearerToken(token)
    .json({ customerId: customer.body().data.id, name: 'Sweetbriar – Interior', workType: 'interior' })
  const estimate = await client
    .post('/estimates')
    .bearerToken(token)
    .json({
      jobId: job.body().data.id,
      number: 31,
      issueDate: '2026-10-26',
      lines: [
        { lineDate: '2026-10-26', unitLabel: 'APT#13', description: 'Painting', amount: 3250 },
        { description: 'Additional Work:', isSectionHeader: true, amount: 999 },
        { unitLabel: 'APT#8', description: 'Repair', men: 1, hours: 5, amount: 150.5 },
      ],
      ...overrides,
    })
  return { customer, job, estimate }
}

test.group('Negocio: clientes, obras, presupuestos e invoices', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('aislamiento: A no ve ni toca datos de B en las 4 tablas', async ({ client, assert }) => {
    const { bCustomer, bJob, bEstimate, bInvoice } = await seed()
    const token = await tokenFor(client, ADMIN_A)

    for (const url of ['/customers', '/jobs', '/estimates', '/invoices']) {
      const list = await client.get(url).bearerToken(token)
      list.assertStatus(200)
      assert.lengthOf(list.body().data, 0, url)
    }
    for (const url of [
      `/customers/${bCustomer.id}`,
      `/jobs/${bJob.id}`,
      `/estimates/${bEstimate.id}`,
      `/invoices/${bInvoice.id}`,
      `/estimates/${bEstimate.id}/pdf`,
    ]) {
      ;(await client.get(url).bearerToken(token)).assertStatus(404)
    }
    ;(await client.put(`/customers/${bCustomer.id}`).bearerToken(token).json({ name: 'x' })).assertStatus(404)
    ;(await client.delete(`/jobs/${bJob.id}`).bearerToken(token)).assertStatus(404)
    ;(await client.post(`/estimates/${bEstimate.id}/invoice`).bearerToken(token)).assertStatus(404)
    ;(await client.post(`/invoices/${bInvoice.id}/status`).bearerToken(token).json({ status: 'void' })).assertStatus(404)

    // No puede crear una obra para un cliente de B ni un presupuesto en una obra de B
    const job = await client.post('/jobs').bearerToken(token).json({ customerId: bCustomer.id, name: 'Hack' })
    job.assertStatus(422)
    const est = await client
      .post('/estimates')
      .bearerToken(token)
      .json({ jobId: bJob.id, number: 9, issueDate: '2026-11-01', lines: [] })
    est.assertStatus(422)
  })

  test('Customer ID autogenerado por empresa (1.001, 1.002…), no editable', async ({ client, assert }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const first = await client.post('/customers').bearerToken(token).json({ name: 'Uno', externalCode: '9.999' })
    first.assertStatus(201)
    assert.equal(first.body().data.externalCode, '1.001')
    const second = await client.post('/customers').bearerToken(token).json({ name: 'Dos' })
    assert.equal(second.body().data.externalCode, '1.002')
    const edited = await client
      .put(`/customers/${first.body().data.id}`)
      .bearerToken(token)
      .json({ name: 'Uno bis', externalCode: 'X' })
    assert.equal(edited.body().data.externalCode, '1.001')
  })

  test('invoice con cliente, dirección y obra escritos: los crea o reutiliza por nombre', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const body = {
      customerName: 'Acme Homes',
      address: '12 Main St, Providence, RI',
      jobName: 'Casa Smith',
      number: 1,
      issueDate: '2026-12-21',
      lines: [{ description: 'Painting', amount: 500 }],
    }
    const created = await client.post('/estimates').bearerToken(token).json(body)
    created.assertStatus(201)
    const data = created.body().data
    assert.equal(data.customer.name, 'Acme Homes')
    assert.equal(data.customer.address, '12 Main St, Providence, RI')
    assert.equal(data.customer.externalCode, '1.001')
    assert.equal(data.job.name, 'Casa Smith')
    assert.equal(data.job.address, '12 Main St, Providence, RI')

    // Mismos nombres (otras mayúsculas): reutiliza cliente y obra
    const again = await client
      .post('/estimates')
      .bearerToken(token)
      .json({ ...body, customerName: 'acme homes', jobName: 'CASA SMITH', number: 2 })
    again.assertStatus(201)
    assert.equal(again.body().data.customerId, data.customerId)
    assert.equal(again.body().data.jobId, data.jobId)
    assert.lengthOf((await client.get('/customers').bearerToken(token)).body().data, 1)

    // Editar: otra obra del mismo cliente se crea y el invoice pasa a ella
    const moved = await client
      .put(`/estimates/${data.id}`)
      .bearerToken(token)
      .json({ customerName: 'Acme Homes', address: '12 Main St, Providence, RI', jobName: 'Casa Jones' })
    moved.assertStatus(200)
    assert.notEqual(moved.body().data.jobId, data.jobId)
    assert.equal(moved.body().data.job.name, 'Casa Jones')
    assert.equal(moved.body().data.customerId, data.customerId)

    // Falta la obra: error de validación en jobName
    const missing = await client
      .post('/estimates')
      .bearerToken(token)
      .json({ ...body, jobName: undefined, number: 3 })
    missing.assertStatus(422)
    assert.equal(missing.body().errors[0].field, 'jobName')
  })

  test('calcula el total ignorando los subtítulos de sección', async ({ client, assert }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token)
    estimate.assertStatus(201)
    const data = estimate.body().data
    assert.equal(data.total, 3400.5)
    assert.equal(data.subtotal, 3400.5)
    assert.lengthOf(data.lines, 3)
    assert.equal(data.lines[1].amount, 0)
    assert.isTrue(data.lines[1].isSectionHeader)

    const updated = await client
      .put(`/estimates/${data.id}`)
      .bearerToken(token)
      .json({ lines: [{ description: 'Only', amount: 10.255 }] })
    updated.assertStatus(200)
    assert.equal(updated.body().data.total, 10.26)
  })

  test('rechaza un número de presupuesto repetido en la misma obra y sugiere max+1', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { job } = await createEstimate(client, token)
    const jobId = job.body().data.id

    const dup = await client
      .post('/estimates')
      .bearerToken(token)
      .json({ jobId, number: 31, issueDate: '2026-11-02', lines: [] })
    dup.assertStatus(422)
    assert.equal(dup.body().errors[0].field, 'number')

    const defaults = await client.get(`/estimates/defaults?jobId=${jobId}`).bearerToken(token)
    assert.equal(defaults.body().data.number, 32)
  })

  test('genera un invoice desde un presupuesto aprobado, una sola vez salvo anulación', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token)
    const id = estimate.body().data.id

    // Borrador → no se puede facturar
    const notApproved = await client.post(`/estimates/${id}/invoice`).bearerToken(token)
    notApproved.assertStatus(409)
    assert.equal(notApproved.body().errors[0].code, 'E_ESTIMATE_NOT_APPROVED')

    ;(await client.post(`/estimates/${id}/status`).bearerToken(token).json({ status: 'approved' })).assertStatus(200)

    const invoice = await client
      .post(`/estimates/${id}/invoice`)
      .bearerToken(token)
      .json({ issueDate: '2026-12-01', dueDate: '2026-12-16' })
    invoice.assertStatus(201)
    const inv = invoice.body().data
    assert.equal(inv.number, 1)
    assert.equal(inv.status, 'draft')
    assert.equal(inv.total, 3400.5)
    assert.equal(inv.dueDate, '2026-12-16')
    assert.lengthOf(inv.lines, 3)
    assert.equal(inv.estimate.number, 31)

    const est = await client.get(`/estimates/${id}`).bearerToken(token)
    assert.equal(est.body().data.status, 'invoiced')

    // Ya facturado: ni otro invoice ni edición del presupuesto
    const again = await client.post(`/estimates/${id}/invoice`).bearerToken(token)
    again.assertStatus(409)
    ;(await client.put(`/estimates/${id}`).bearerToken(token).json({ notes: 'x' })).assertStatus(409)

    // El invoice en borrador se edita; emitido ya no
    const edited = await client
      .put(`/invoices/${inv.id}`)
      .bearerToken(token)
      .json({ lines: [{ description: 'Final', amount: 3000 }] })
    edited.assertStatus(200)
    assert.equal(edited.body().data.total, 3000)
    ;(await client.post(`/invoices/${inv.id}/status`).bearerToken(token).json({ status: 'issued' })).assertStatus(200)
    ;(await client.put(`/invoices/${inv.id}`).bearerToken(token).json({ notes: 'x' })).assertStatus(409)

    const paid = await client.post(`/invoices/${inv.id}/status`).bearerToken(token).json({ status: 'paid' })
    assert.isNotNull(paid.body().data.paidAt)
    ;(await client.post(`/invoices/${inv.id}/status`).bearerToken(token).json({ status: 'draft' })).assertStatus(409)

    // Anulado → el presupuesto vuelve a aprobado y se puede facturar otra vez
    ;(await client.post(`/invoices/${inv.id}/status`).bearerToken(token).json({ status: 'issued' })).assertStatus(200)
    ;(await client.post(`/invoices/${inv.id}/status`).bearerToken(token).json({ status: 'void' })).assertStatus(200)
    assert.equal((await client.get(`/estimates/${id}`).bearerToken(token)).body().data.status, 'approved')
    const second = await client.post(`/estimates/${id}/invoice`).bearerToken(token)
    second.assertStatus(201)
    assert.equal(second.body().data.number, 2)

    const summary = await client.get('/company/summary').bearerToken(token)
    assert.equal(summary.body().data.invoices.void.count, 1)
    assert.equal(summary.body().data.invoices.draft.total, 3400.5)
  })

  test('genera los PDF de presupuesto e invoice', async ({ client, assert }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token, { status: 'approved' })
    const id = estimate.body().data.id

    const pdf = await client.get(`/estimates/${id}/pdf`).bearerToken(token)
    pdf.assertStatus(200)
    pdf.assertHeader('content-type', 'application/pdf')
    const raw = pdf.body()
    const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(pdf.text() ?? '', 'binary')
    assert.equal(bytes.subarray(0, 5).toString(), '%PDF-')

    const inv = await client.post(`/estimates/${id}/invoice`).bearerToken(token)
    const invPdf = await client.get(`/invoices/${inv.body().data.id}/pdf`).bearerToken(token)
    invPdf.assertStatus(200)
    invPdf.assertHeader('content-type', 'application/pdf')
  })

  test('importador en dry-run: totales esperados de los 12 Excel', async ({ assert }) => {
    const base = app.makePath('..', '..', 'invoice')
    if (!existsSync(path.join(base, 'cliente1'))) {
      assert.plan(0)
      return // carpeta de Excel no disponible en este equipo
    }
    const company = await Company.create({ name: 'BBB', slug: 'bbb-test', primaryColor: '#1F5C99' })

    const c1 = await importEstimatesFolder({
      folder: path.join(base, 'cliente1'),
      companySlug: company.slug,
      dryRun: true,
    })
    const c2 = await importEstimatesFolder({
      folder: path.join(base, 'cliente2'),
      companySlug: company.slug,
      dryRun: true,
    })

    const totals = (r: typeof c1) => Object.fromEntries(r.rows.map((row) => [row.number, row.total]))
    assert.deepEqual(totals(c1), { 31: 6800, 32: 6125, 33: 6125, 34: 6125, 35: 6425, 36: 6125 })
    assert.deepEqual(totals(c2), { 20: 3600, 21: 7500, 22: 10000, 23: 6700, 24: 5550, 25: 1800 })
    assert.equal(c1.total, 37725)
    assert.equal(c2.total, 35150)
    assert.equal(c1.total + c2.total, 72875)
    assert.equal(c1.customer, 'Stand Corporation')
    assert.equal(c2.job, '1 Sweet Briar Rd, Barrington RI 02806 – Exterior')
    // dry-run no escribe nada
    assert.lengthOf(await Estimate.query().where('company_id', company.id), 0)
  })

  test('un superadmin no usa las rutas de negocio (403)', async ({ client }) => {
    await seed()
    await User.create({
      email: 'super@test.local',
      password: 'Secret123!',
      fullName: 'S',
      role: 'superadmin',
      companyId: null,
    })
    const token = await tokenFor(client, { email: 'super@test.local', password: 'Secret123!' })
    ;(await client.get('/estimates').bearerToken(token)).assertStatus(403)
  })
})
