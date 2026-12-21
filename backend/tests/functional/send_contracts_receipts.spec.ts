import { test } from '@japa/runner'
import { ApiRequest } from '@japa/api-client'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import Contract from '#models/contract'
import Receipt from '#models/receipt'

const ADMIN = { email: 'send@acme.test', password: 'Secret123!' }
const OTHER = { email: 'send@blue.test', password: 'Secret123!' }

function binaryParser(res: any, cb: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = []
  res.on('data', (c: Buffer) => chunks.push(Buffer.from(c)))
  res.on('end', () => cb(null, Buffer.concat(chunks)))
}

async function seed() {
  const a = await Company.create({
    name: 'Acme Painting',
    slug: 'acme-send-cr',
    primaryColor: '#1F5C99',
    notificationEmail: 'owner@acme.test',
  })
  const b = await Company.create({ name: 'Blue', slug: 'blue-send-cr', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN, fullName: 'Ana', role: 'company_admin', companyId: a.id })
  await User.create({ ...OTHER, fullName: 'B', role: 'company_admin', companyId: b.id })
  const customer = await Customer.create({
    companyId: a.id,
    name: 'Jane Owner',
    email: 'jane@owner.test',
  })
  const job = await Job.create({ companyId: a.id, customerId: customer.id, name: 'Elm St' })
  const contract = await Contract.create({
    companyId: a.id,
    kind: 'contract',
    customerId: customer.id,
    jobId: job.id,
    tempNumber: 1,
    contractDate: DateTime.fromISO('2026-12-20'),
    clientName: 'Jane Owner',
    clientPhone: '(401) 555-0123',
    contractorName: 'Acme Painting LLC',
    totalPrice: 1000,
    status: 'draft',
    locale: 'en',
  })
  const receipt = await Receipt.create({
    companyId: a.id,
    number: 1,
    customerId: customer.id,
    jobId: job.id,
    receiptDate: DateTime.fromISO('2026-12-21'),
    clientName: 'Jane Owner',
    amount: 450.5,
    description: 'Deposit',
    paymentMethod: 'zelle',
    status: 'draft',
    locale: 'en',
  })
  return { a, b, customer, contract, receipt }
}

const login = async (client: any, who: typeof ADMIN) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

test.group('Enviar contratos y recibos por correo o WhatsApp', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.setup(() => {
    ApiRequest.addParser('application/pdf', binaryParser)
    return () => ApiRequest.removeParser('application/pdf')
  })

  test('contrato por correo: PDF adjunto, queda emitido (C-0001) y enviado, con historial', async ({
    client,
    assert,
  }) => {
    const { customer, contract } = await seed()
    const token = await login(client, ADMIN)

    const setup = await client
      .post('/document-sends/setup')
      .bearerToken(token)
      .json({ type: 'contract', ids: [contract.id] })
    setup.assertStatus(200)
    const g = setup.body().data.groups[0]
    assert.equal(g.email, 'jane@owner.test')
    assert.equal(g.phone, '(401) 555-0123')
    assert.isTrue(g.phoneValid)
    assert.equal(g.documents[0].label, 'C-BORR-0001')
    assert.equal(g.documents[0].total, 1000)

    const fake = mail.fake()
    try {
      const res = await client
        .post('/document-sends/email')
        .bearerToken(token)
        .json({
          type: 'contract',
          ids: [contract.id],
          recipients: [{ customerId: customer.id, to: 'jane@owner.test' }],
        })
      res.assertStatus(200)
      assert.equal(res.body().data.results[0].status, 'sent')
      const sent = fake.mails.sent()
      assert.lengthOf(sent, 1)
      const msg = sent[0].message.toJSON().message as any
      assert.equal(msg.subject, 'Contract C-0001 – Acme Painting')
      assert.include(String(msg.text), '$1,000.00')
      assert.lengthOf(msg.attachments, 1)
      assert.equal(msg.attachments[0].filename, '12-20-2026-Contrato-C-0001.pdf')
    } finally {
      mail.restore()
    }

    const after = await Contract.findOrFail(contract.id)
    assert.equal(after.status, 'sent')
    assert.equal(after.number, 1)
    assert.isNotNull(after.clauses)

    const history = await client
      .get('/document-sends')
      .qs({ type: 'contract', documentId: contract.id })
      .bearerToken(token)
    history.assertStatus(200)
    assert.lengthOf(history.body().data.sends, 1)
    assert.equal(history.body().data.sends[0].channel, 'email')
  })

  test('contrato: si el correo falla no cambia nada', async ({ client, assert }) => {
    const { customer, contract } = await seed()
    const token = await login(client, ADMIN)
    const send = mail.send
    mail.send = (async () => {
      throw new Error('SMTP down')
    }) as any
    try {
      const res = await client
        .post('/document-sends/email')
        .bearerToken(token)
        .json({
          type: 'contract',
          ids: [contract.id],
          recipients: [{ customerId: customer.id, to: 'jane@owner.test' }],
        })
      assert.equal(res.body().data.results[0].status, 'failed')
    } finally {
      mail.send = send
    }
    const after = await Contract.findOrFail(contract.id)
    assert.equal(after.status, 'draft')
    assert.isNull(after.number)
    assert.isNull(after.clauses)
  })

  test('recibo por WhatsApp: wa.me con enlace público al PDF; teléfono del contrato o el dado', async ({
    client,
    assert,
  }) => {
    const { customer, receipt, contract } = await seed()
    const token = await login(client, ADMIN)

    // El cliente no tiene teléfono: hace falta darlo
    const noPhone = await client
      .post('/document-sends/whatsapp')
      .bearerToken(token)
      .json({ type: 'receipt', ids: [receipt.id] })
    noPhone.assertStatus(422)

    const res = await client
      .post('/document-sends/whatsapp')
      .bearerToken(token)
      .json({
        type: 'receipt',
        ids: [receipt.id],
        phones: [{ customerId: customer.id, phone: '401 555 0199', saveToCustomer: true }],
      })
    res.assertStatus(200)
    const chat = res.body().data.chats[0]
    assert.equal(chat.phone, '+14015550199')
    assert.include(chat.text, 'receipt R-0001')
    assert.include(chat.text, '$450.50')
    const url = chat.text.match(/\/api\/public\/documents\/([\w-]+)/)
    const pdf = await client.get(`/public/documents/${url[1]}`)
    pdf.assertStatus(200)
    assert.equal(pdf.body().subarray(0, 4).toString(), '%PDF')
    assert.equal((await Customer.findOrFail(customer.id)).phone, '+14015550199')
    assert.equal((await Receipt.findOrFail(receipt.id)).status, 'draft')

    // Contrato por WhatsApp: se emite (el cliente ve el número definitivo) pero sigue en borrador
    const c = await client
      .post('/document-sends/whatsapp')
      .bearerToken(token)
      .json({ type: 'contract', ids: [contract.id] })
    c.assertStatus(200)
    assert.include(c.body().data.chats[0].text, 'C-0001')
    const after = await Contract.findOrFail(contract.id)
    assert.equal(after.number, 1)
    assert.equal(after.status, 'draft')

    const rows = await db.from('document_sends').where('channel', 'whatsapp').orderBy('id')
    assert.deepEqual(
      rows.map((r) => r.document_type),
      ['receipt', 'contract']
    )
  })

  test('recibo anulado no se envía ni se abre por enlace; otra empresa → 404', async ({
    client,
    assert,
  }) => {
    const { receipt } = await seed()
    const token = await login(client, ADMIN)
    const tokenB = await login(client, OTHER)

    ;(
      await client
        .post('/document-sends/setup')
        .bearerToken(tokenB)
        .json({ type: 'receipt', ids: [receipt.id] })
    ).assertStatus(404)
    ;(
      await client
        .get('/document-sends')
        .qs({ type: 'receipt', documentId: receipt.id })
        .bearerToken(tokenB)
    ).assertStatus(404)

    const res = await client
      .post('/document-sends/whatsapp')
      .bearerToken(token)
      .json({ type: 'receipt', ids: [receipt.id], phones: [{ customerId: receipt.customerId, phone: '4015550199' }] })
    const url = res.body().data.chats[0].text.match(/\/api\/public\/documents\/([\w-]+)/)

    receipt.status = 'void'
    await receipt.save()
    ;(await client.get(`/public/documents/${url[1]}`)).assertStatus(404)
    const setup = await client
      .post('/document-sends/setup')
      .bearerToken(token)
      .json({ type: 'receipt', ids: [receipt.id] })
    assert.lengthOf(setup.body().data.groups, 0)
    assert.equal(setup.body().data.skipped[0].label, 'R-0001')
  })

  test('recibos: copiar (borrador nuevo sin firmas ni fotos) y exportar varios PDF en .zip', async ({
    client,
    assert,
  }) => {
    const { receipt } = await seed()
    const token = await login(client, ADMIN)
    const tokenB = await login(client, OTHER)
    receipt.merge({ status: 'signed', clientSignature: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=' })
    await receipt.save()

    const copy = await client
      .post(`/receipts/${receipt.id}/copy`)
      .bearerToken(token)
      .json({ receiptDate: '2026-12-22' })
    copy.assertStatus(201)
    const c = copy.body().data
    assert.equal(c.label, 'R-0002')
    assert.equal(c.status, 'draft')
    assert.equal(c.amount, 450.5)
    assert.equal(c.description, 'Deposit')
    assert.equal(c.customerId, receipt.customerId)
    assert.equal(c.receiptDate, '2026-12-22')
    assert.isNull(c.signatures.client)
    ;(await client.post(`/receipts/${receipt.id}/copy`).bearerToken(tokenB).json({})).assertStatus(
      404
    )

    const zip = await client
      .post('/receipts/export')
      .bearerToken(token)
      .json({ ids: [receipt.id, c.id] })
    zip.assertStatus(200)
    assert.equal(zip.header('content-type'), 'application/zip')
    assert.match(zip.header('content-disposition') ?? '', /Recibos-.*\.zip/)
    ;(
      await client
        .post('/receipts/export')
        .bearerToken(tokenB)
        .json({ ids: [receipt.id] })
    ).assertStatus(404)
  })

  test('correo del cliente escrito en invoice, recibo y contrato: se guarda en el cliente y lo propone el envío', async ({
    client,
    assert,
  }) => {
    const { a, customer, contract, receipt } = await seed()
    const token = await login(client, ADMIN)
    const setupEmail = async (type: string, id: number) =>
      (
        await client.post('/document-sends/setup').bearerToken(token).json({ type, ids: [id] })
      ).body().data.groups[0].email

    // Invoice con cliente nuevo escrito a mano
    const inv = await client
      .post('/estimates')
      .bearerToken(token)
      .json({
        customerName: 'New Owner',
        jobName: 'Oak St',
        customerEmail: 'New.Owner@Example.test',
        number: 1,
        issueDate: '2026-12-21',
        lines: [{ description: 'Painting', amount: 500 }],
      })
    inv.assertStatus(201)
    assert.equal(inv.body().data.customer.email, 'new.owner@example.test')
    assert.equal(await setupEmail('estimate', inv.body().data.id), 'new.owner@example.test')
    // Correo inválido → 422
    ;(
      await client
        .put(`/estimates/${inv.body().data.id}`)
        .bearerToken(token)
        .json({ customerEmail: 'nope' })
    ).assertStatus(422)

    // Recibo: cambia el correo del cliente existente
    ;(
      await client
        .put(`/receipts/${receipt.id}`)
        .bearerToken(token)
        .json({ customerEmail: 'jane.new@owner.test' })
    ).assertStatus(200)
    assert.equal((await Customer.findOrFail(customer.id)).email, 'jane.new@owner.test')
    assert.equal(await setupEmail('receipt', receipt.id), 'jane.new@owner.test')

    // Contrato con cliente elegido
    const c = await client
      .put(`/contracts/${contract.id}`)
      .bearerToken(token)
      .json({ customerEmail: 'jane@contract.test' })
    c.assertStatus(200)
    assert.equal(c.body().data.customer.email, 'jane@contract.test')
    assert.equal(await setupEmail('contract', contract.id), 'jane@contract.test')

    // Contrato sin cliente pero con nombre: busca o crea el cliente y lo enlaza
    const loose = await client
      .post('/contracts')
      .bearerToken(token)
      .json({ kind: 'contract', clientName: 'Walk In Client', customerEmail: 'walkin@client.test' })
    loose.assertStatus(201)
    const created = await Customer.query().where('company_id', a.id).where('name', 'Walk In Client').firstOrFail()
    assert.equal(created.email, 'walkin@client.test')
    assert.equal(loose.body().data.customerId, created.id)
  })
})

