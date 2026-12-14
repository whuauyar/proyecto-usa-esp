import { test } from '@japa/runner'
import { ApiRequest } from '@japa/api-client'
import { DateTime } from 'luxon'
import JSZip from 'jszip'
import testUtils from '@adonisjs/core/services/test_utils'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import EstimateLine from '#models/estimate_line'
import Contract from '#models/contract'
import CompanyDocumentText from '#models/company_document_text'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }

function binaryParser(res: any, cb: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = []
  res.on('data', (c: Buffer) => chunks.push(Buffer.from(c)))
  res.on('end', () => cb(null, Buffer.concat(chunks)))
}

async function seed() {
  const a = await Company.create({
    name: 'Acme',
    legalName: 'Acme Painting LLC',
    slug: 'acme',
    primaryColor: '#1F5C99',
    phone: '401-000-0000',
    address: '1 Main St, Providence RI',
    registrationNumber: 'RI-12345',
    defaultLocale: 'en',
  })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  const customer = await Customer.create({ companyId: a.id, name: 'Jane Owner', phone: '401-555-0101', address: '9 Elm St', cityStateZip: 'Warwick, RI 02888' })
  const job = await Job.create({ companyId: a.id, customerId: customer.id, name: 'House', address: '9 Elm St', workType: 'exterior' })
  const mk = (status: string, number: number) =>
    Estimate.create({ companyId: a.id, customerId: customer.id, jobId: job.id, number, issueDate: DateTime.fromISO('2026-12-01'), status: status as any, total: 6125, subtotal: 6125 })
  const approved = await mk('approved', 36)
  await EstimateLine.createMany([
    { estimateId: approved.id, position: 0, unitLabel: 'Front porch', description: 'Scrape and paint', amount: 4000, isSectionHeader: false },
    { estimateId: approved.id, position: 1, unitLabel: 'Trim', description: 'Two coats', amount: 2125, isSectionHeader: false },
  ])
  const draft = await mk('draft', 37)
  return { a, b, customer, job, approved, draft }
}
const login = async (client: any, creds = ADMIN_A) => (await client.post('/auth/login').json(creds)).body().data.token as string

test.group('Pre-contratos y contratos', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.setup(() => {
    for (const type of ['application/zip', 'application/pdf']) ApiRequest.addParser(type, binaryParser)
    return () => {
      for (const type of ['application/zip', 'application/pdf']) ApiRequest.removeParser(type)
    }
  })

  test('se genera desde un presupuesto aprobado (y no desde uno sin aprobar)', async ({ client, assert }) => {
    const { approved, draft, customer, job } = await seed()
    const token = await login(client)

    const res = await client.post(`/estimates/${approved.id}/contract`).bearerToken(token).json({ kind: 'contract' })
    res.assertStatus(201)
    const c = res.body().data
    assert.equal(c.label, 'C-BORR-0001')
    assert.equal(c.status, 'draft')
    assert.equal(c.estimateId, approved.id)
    assert.equal(c.customerId, customer.id)
    assert.equal(c.jobId, job.id)
    assert.equal(c.totalPrice, 6125)
    assert.equal(c.clientName, 'Jane Owner')
    assert.equal(c.clientAddress, '9 Elm St, Warwick, RI 02888')
    assert.equal(c.contractorName, 'Acme Painting LLC')
    assert.equal(c.contractorRegistration, 'RI-12345')
    assert.include(c.scopeDescription, 'Front porch – Scrape and paint')
    assert.deepEqual(c.payments.map((p: any) => [p.kind, p.amount]), [['deposit', 1837.5], ['progress', 2450], ['final', 1837.5]])

    const pre = await client.post(`/estimates/${approved.id}/contract`).bearerToken(token).json({ kind: 'pre_contract' })
    assert.equal(pre.body().data.label, 'PC-BORR-0001')

    const bad = await client.post(`/estimates/${draft.id}/contract`).bearerToken(token).json({ kind: 'contract' })
    bad.assertStatus(409)
    assert.equal(bad.body().errors[0].code, 'E_ESTIMATE_NOT_APPROVED')
  })

  test('los pagos deben sumar el precio total', async ({ client, assert }) => {
    await seed()
    const token = await login(client)
    const base = { kind: 'contract', clientName: 'X', totalPrice: 1000 }
    const bad = await client.post('/contracts').bearerToken(token).json({
      ...base,
      payments: [{ kind: 'deposit', amount: 300 }, { kind: 'final', amount: 600 }],
    })
    bad.assertStatus(422)
    assert.equal(bad.body().errors[0].rule, 'paymentsSum')
    assert.include(bad.body().errors[0].message, '900.00')

    const ok = await client.post('/contracts').bearerToken(token).json({
      ...base,
      payments: [{ kind: 'deposit', percent: 25 }, { kind: 'progress', amount: 500, milestone: 'Drywall' }, { kind: 'final', amount: 250 }],
    })
    ok.assertStatus(201)
    const c = ok.body().data
    assert.equal(c.payments[0].amount, 250)

    // Cambiar el total sin ajustar los pagos se rechaza
    ;(await client.put(`/contracts/${c.id}`).bearerToken(token).json({ totalPrice: 1200 })).assertStatus(422)
    // Sin pagos, cualquier total vale (las líneas salen en blanco en el PDF)
    ;(await client.put(`/contracts/${c.id}`).bearerToken(token).json({ totalPrice: 1200, payments: [] })).assertStatus(200)
  })

  test('numeración temporal y definitiva por empresa y tipo; reglas por estado', async ({ client, assert }) => {
    await seed()
    const token = await login(client)
    const create = async (kind: string) => (await client.post('/contracts').bearerToken(token).json({ kind })).body().data
    const c1 = await create('contract')
    const c2 = await create('contract')
    const p1 = await create('pre_contract')
    assert.deepEqual([c1.label, c2.label, p1.label], ['C-BORR-0001', 'C-BORR-0002', 'PC-BORR-0001'])

    const status = (id: number, body: object) => client.post(`/contracts/${id}/status`).bearerToken(token).json(body)
    const sent2 = (await status(c2.id, { status: 'sent' })).body().data
    assert.equal(sent2.label, 'C-0001')
    const signed1 = (await status(c1.id, { status: 'signed', signedAt: '2026-12-10' })).body().data
    assert.equal(signed1.label, 'C-0002')
    assert.equal(signed1.signedAt, '2026-12-10')
    assert.equal((await status(p1.id, { status: 'sent' })).body().data.label, 'PC-0001')

    // Firmado: no se edita, no se borra, no vuelve atrás; sí se anula con motivo
    ;(await client.put(`/contracts/${c1.id}`).bearerToken(token).json({ clientName: 'Y' })).assertStatus(409)
    ;(await client.delete(`/contracts/${c1.id}`).bearerToken(token)).assertStatus(409)
    ;(await status(c1.id, { status: 'draft' })).assertStatus(409)
    ;(await client.post(`/contracts/${c1.id}/void`).bearerToken(token).json({ reason: '' })).assertStatus(422)
    const voided = await client.post(`/contracts/${c1.id}/void`).bearerToken(token).json({ reason: 'Cliente desistió' })
    assert.equal(voided.body().data.status, 'void')
    assert.equal(voided.body().data.label, 'C-0002')

    // Enviado: se edita; borrador: se borra; un borrador no se anula
    ;(await client.put(`/contracts/${c2.id}`).bearerToken(token).json({ clientName: 'Z' })).assertStatus(200)
    const c3 = await create('contract')
    ;(await client.post(`/contracts/${c3.id}/void`).bearerToken(token).json({ reason: 'nada' })).assertStatus(409)
    ;(await client.delete(`/contracts/${c3.id}`).bearerToken(token)).assertStatus(200)

    // Copia: borrador con numeración temporal nueva
    const copy = (await client.post(`/contracts/${c2.id}/copy`).bearerToken(token).json({})).body().data
    assert.equal(copy.label, 'C-BORR-0003') // el borrador eliminado liberó el 0003
    assert.equal(copy.copiedFromId, c2.id)
    assert.equal(copy.status, 'draft')
  })

  test('un pre-contrato enviado o firmado se convierte en contrato (una sola vez)', async ({ client, assert }) => {
    const { approved } = await seed()
    const token = await login(client)
    const pre = (await client.post(`/estimates/${approved.id}/contract`).bearerToken(token).json({ kind: 'pre_contract' })).body().data
    ;(await client.post(`/contracts/${pre.id}/convert`).bearerToken(token).json({})).assertStatus(409) // borrador
    await client.post(`/contracts/${pre.id}/status`).bearerToken(token).json({ status: 'signed' })

    const res = await client.post(`/contracts/${pre.id}/convert`).bearerToken(token).json({})
    res.assertStatus(201)
    const c = res.body().data
    assert.equal(c.kind, 'contract')
    assert.equal(c.label, 'C-BORR-0001')
    assert.equal(c.fromContractId, pre.id)
    assert.equal(c.totalPrice, 6125)
    assert.lengthOf(c.payments, 3)
    assert.equal(c.estimateId, approved.id)
    ;(await client.post(`/contracts/${pre.id}/convert`).bearerToken(token).json({})).assertStatus(409)
    ;(await client.post(`/contracts/${c.id}/convert`).bearerToken(token).json({})).assertStatus(409)
  })

  test('las cláusulas se copian al emitir: cambiar la plantilla no altera lo enviado', async ({ client, assert }) => {
    const { a } = await seed()
    const token = await login(client)
    const setClause = (content: string) =>
      client.put('/company/document-texts').bearerToken(token).json({
        texts: [{ documentType: 'contract', key: 'termination', locale: 'en', content }],
      })
    ;(await setClause('Original clause with {days} days.')).assertStatus(200)
    const c = (await client.post('/contracts').bearerToken(token).json({ kind: 'contract', terminationNoticeDays: 10 })).body().data
    await client.post(`/contracts/${c.id}/status`).bearerToken(token).json({ status: 'sent' })
    await setClause('Changed clause.')

    const sent = await Contract.findOrFail(c.id)
    assert.equal(sent.clauses?.termination, 'Original clause with {days} days.')
    assert.equal(sent.clauses?.scope_intro, 'The contractor agrees to furnish all labor, materials, and equipment to complete the following work:')

    // Un borrador nuevo sí usa el texto actual
    const draft = (await client.post('/contracts').bearerToken(token).json({ kind: 'contract' })).body().data
    assert.isFalse(draft.clausesLocked)
    await client.post(`/contracts/${draft.id}/status`).bearerToken(token).json({ status: 'sent' })
    assert.equal((await Contract.findOrFail(draft.id)).clauses?.termination, 'Changed clause.')
    assert.equal((await CompanyDocumentText.query().where('company_id', a.id).where('key', 'termination')).length, 1)
  })

  test('PDF (ver y descargar), zip y aislamiento entre empresas', async ({ client, assert }) => {
    const { approved } = await seed()
    const token = await login(client)
    const c = (await client.post(`/estimates/${approved.id}/contract`).bearerToken(token).json({ kind: 'contract', contractDate: '2026-12-13' })).body().data
    const pre = (await client.post('/contracts').bearerToken(token).json({ kind: 'pre_contract', contractDate: '2026-12-13', locale: 'es' })).body().data

    const pdf = await client.get(`/contracts/${c.id}/pdf`).bearerToken(token)
    pdf.assertStatus(200)
    pdf.assertHeader('content-type', 'application/pdf')
    assert.equal((pdf.body() as Buffer).subarray(0, 5).toString(), '%PDF-')
    assert.match(pdf.header('content-disposition')!, /^inline; filename="12-13-2026-Contrato-C-BORR-0001\.pdf"/)
    const dl = await client.get(`/contracts/${pre.id}/pdf`).qs({ download: 1 }).bearerToken(token)
    assert.match(dl.header('content-disposition')!, /^attachment; filename="12-13-2026-PreContrato-PC-BORR-0001\.pdf"/)

    const zip = await client.post('/contracts/export').bearerToken(token).json({ ids: [c.id, pre.id] })
    zip.assertStatus(200)
    const files = Object.keys((await JSZip.loadAsync(zip.body() as Buffer)).files).sort()
    assert.deepEqual(files, ['12-13-2026-Contrato-C-BORR-0001.pdf', '12-13-2026-PreContrato-PC-BORR-0001.pdf'])

    // Otra empresa no ve, no edita, no descarga ni genera desde mis presupuestos
    const other = await login(client, ADMIN_B)
    ;(await client.get(`/contracts/${c.id}`).bearerToken(other)).assertStatus(404)
    ;(await client.put(`/contracts/${c.id}`).bearerToken(other).json({ clientName: 'x' })).assertStatus(404)
    ;(await client.get(`/contracts/${c.id}/pdf`).bearerToken(other)).assertStatus(404)
    ;(await client.post('/contracts/export').bearerToken(other).json({ ids: [c.id] })).assertStatus(404)
    ;(await client.post(`/estimates/${approved.id}/contract`).bearerToken(other).json({ kind: 'contract' })).assertStatus(404)
    assert.lengthOf((await client.get('/contracts').bearerToken(other)).body().data, 0)
    assert.lengthOf((await client.get('/contracts').qs({ kind: 'pre_contract' }).bearerToken(token)).body().data, 1)
  })
})
