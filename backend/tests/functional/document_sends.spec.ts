import { test } from '@japa/runner'
import { ApiRequest } from '@japa/api-client'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import env from '#start/env'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import Invoice from '#models/invoice'
import DocumentLink from '#models/document_link'
import { createDocumentLink, toE164Digits } from '#services/document_delivery'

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
    slug: 'acme-send',
    primaryColor: '#1F5C99',
    email: 'office@acme.test',
    notificationEmail: 'owner@acme.test, boss@acme.test',
  })
  const b = await Company.create({ name: 'Blue', slug: 'blue-send', primaryColor: '#1F5C99' })
  const adminA = await User.create({
    ...ADMIN_A,
    fullName: 'Ana Admin',
    role: 'company_admin',
    companyId: a.id,
  })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })

  const withEmail = await Customer.create({
    companyId: a.id,
    name: 'Stand Corp',
    email: 'pay@stand.test',
    phone: '(401) 555-0101',
  })
  const noEmail = await Customer.create({ companyId: a.id, name: 'Lone Owner' })
  const jobA = await Job.create({ companyId: a.id, customerId: withEmail.id, name: 'Sweetbriar' })
  const jobB = await Job.create({ companyId: a.id, customerId: noEmail.id, name: 'Elm St' })

  const est = (
    jobId: number,
    customerId: number,
    number: number | null,
    status: Estimate['status'],
    total: number,
    temp?: number
  ) =>
    Estimate.create({
      companyId: a.id,
      customerId,
      jobId,
      number,
      tempNumber: temp ?? null,
      issueDate: DateTime.fromISO('2026-12-01'),
      status,
      subtotal: total,
      total,
    })

  const e31 = await est(jobA.id, withEmail.id, 31, 'approved', 1000)
  const e32 = await est(jobA.id, withEmail.id, null, 'draft', 250.5, 1)
  const e40 = await est(jobB.id, noEmail.id, 40, 'approved', 300)
  const e41 = await est(jobB.id, noEmail.id, 41, 'rejected', 99)

  const bCustomer = await Customer.create({ companyId: b.id, name: 'Blue Customer' })
  const bJob = await Job.create({ companyId: b.id, customerId: bCustomer.id, name: 'Blue Job' })
  const foreign = await Estimate.create({
    companyId: b.id,
    customerId: bCustomer.id,
    jobId: bJob.id,
    number: 1,
    issueDate: DateTime.fromISO('2026-12-01'),
    status: 'approved',
    subtotal: 10,
    total: 10,
  })
  return { a, b, adminA, withEmail, noEmail, e31, e32, e40, e41, foreign }
}

const login = async (client: any, who: typeof ADMIN_A) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

test.group('Presupuestos e invoices: convertir y enviar en lote', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.setup(() => {
    ApiRequest.addParser('application/pdf', binaryParser)
    return () => ApiRequest.removeParser('application/pdf')
  })

  test('convertir a invoice: solo los aprobados; los demás se omiten con el motivo', async ({
    client,
    assert,
  }) => {
    const { e31, e32, e40, e41, foreign } = await seed()
    const token = await login(client, ADMIN_A)

    const res = await client
      .post('/estimates/invoice-batch')
      .bearerToken(token)
      .json({ ids: [e31.id, e32.id, e40.id, e41.id], issue: true })
    res.assertStatus(200)
    const { created, skipped } = res.body().data
    assert.deepEqual(
      created.map((c: any) => c.estimateId),
      [e31.id, e40.id]
    )
    assert.isTrue(created.every((c: any) => c.status === 'issued'))
    assert.sameMembers(
      skipped.map((s: any) => `${s.estimateId}:${s.reason}`),
      [`${e32.id}:not_approved`, `${e41.id}:not_approved`]
    )
    const invoice = await Invoice.findOrFail(created[0].invoiceId)
    assert.equal(
      invoice.dueDate!.toISODate(),
      DateTime.now().startOf('day').plus({ days: 15 }).toISODate()
    )
    assert.equal((await Estimate.findOrFail(e31.id)).status, 'invoiced')

    // De nuevo: ya facturados → se omiten
    const again = await client
      .post('/estimates/invoice-batch')
      .bearerToken(token)
      .json({ ids: [e31.id] })
    assert.equal(again.body().data.skipped[0].reason, 'invoiced')

    // Otra empresa
    ;(
      await client
        .post('/estimates/invoice-batch')
        .bearerToken(token)
        .json({ ids: [foreign.id] })
    ).assertStatus(404)
  })

  test('correo: uno por cliente con todos sus PDF, reply-to de la empresa y registro de envíos', async ({
    client,
    assert,
  }) => {
    const { adminA, withEmail, noEmail, e31, e32, e40 } = await seed()
    const token = await login(client, ADMIN_A)
    const ids = [e31.id, e32.id, e40.id]

    const setup = await client
      .post('/document-sends/setup')
      .bearerToken(token)
      .json({ type: 'estimate', ids })
    setup.assertStatus(200)
    const groups = setup.body().data.groups
    assert.lengthOf(groups, 2)
    assert.equal(groups[0].email, 'pay@stand.test')
    assert.isNull(groups[1].email)
    assert.isTrue(setup.body().data.mail.canSend)

    // El cliente sin correo necesita destinatario
    const missing = await client
      .post('/document-sends/email')
      .bearerToken(token)
      .json({
        type: 'estimate',
        ids,
        recipients: [{ customerId: withEmail.id, to: 'pay@stand.test' }],
      })
    missing.assertStatus(422)
    assert.equal(missing.body().errors[0].code, 'E_RECIPIENT_REQUIRED')

    // Un correo mal escrito (Para o CC) detiene todo el envío
    const send = (to: string, cc?: string) =>
      client
        .post('/document-sends/email')
        .bearerToken(token)
        .json({
          type: 'estimate',
          ids: [e31.id],
          recipients: [{ customerId: withEmail.id, to }],
          cc,
        })
    for (const [to, cc, field] of [
      ['steve@buildxri', undefined, 'recipients.0.to'],
      ['pay@stand..test', undefined, 'recipients.0.to'],
      ['pay@stand.test ap@stand.test', undefined, 'recipients.0.to'],
      ['pay@stand.test', 'office@', 'cc'],
    ] as const) {
      const bad = await send(to, cc)
      bad.assertStatus(422)
      assert.equal(bad.body().errors[0].field, field)
    }

    const fake = mail.fake()
    try {
      const res = await client
        .post('/document-sends/email')
        .bearerToken(token)
        .json({
          type: 'estimate',
          ids,
          recipients: [
            { customerId: withEmail.id, to: 'pay@stand.test, ap@stand.test' },
            { customerId: noEmail.id, to: 'lone@owner.test', saveToCustomer: true },
          ],
          cc: 'office@acme.test',
          subject: 'Estimates {numbers} for {customer}',
        })
      res.assertStatus(200)
      const results = res.body().data.results
      assert.deepEqual(
        results.map((r: any) => r.status),
        ['sent', 'sent']
      )

      const sent = fake.mails.sent()
      assert.lengthOf(sent, 2)
      const first = sent[0].message.toJSON().message as any
      assert.equal(first.subject, 'Estimates #31, #32 for Stand Corp')
      assert.include(String(first.to), 'ap@stand.test')
      assert.include(String(first.cc), 'office@acme.test')
      assert.include(String(first.replyTo), 'owner@acme.test')
      assert.lengthOf(first.attachments, 2)
      assert.isTrue(first.attachments.every((a: any) => a.filename.endsWith('.pdf')))
      assert.include(String(first.text), '$1,250.50')
      // Firma de la empresa al final (texto y HTML) y HTML completo con idioma
      assert.match(String(first.text), /\n--\n/)
      assert.include(String(first.html), '<html lang="')
      assert.include(String(first.html), '<meta charset="utf-8">')
      assert.include(String(first.html), 'office@acme.test')
      const second = sent[1].message.toJSON().message as any
      assert.lengthOf(second.attachments, 1)
    } finally {
      mail.restore()
    }

    // El borrador pasó a enviado con número definitivo; el aprobado no cambia
    const e32After = await Estimate.findOrFail(e32.id)
    assert.equal(e32After.status, 'sent')
    assert.equal(e32After.number, 32)
    assert.equal((await Estimate.findOrFail(e31.id)).status, 'approved')
    assert.equal((await Customer.findOrFail(noEmail.id)).email, 'lone@owner.test')

    const rows = await db.from('document_sends').orderBy('id')
    assert.lengthOf(rows, 2)
    assert.deepEqual(rows[0].document_ids, [e31.id, e32.id])
    assert.deepEqual(rows[0].recipients, ['pay@stand.test', 'ap@stand.test'])
    assert.equal(rows[0].user_id, adminA.id)
    assert.equal(rows[0].channel, 'email')

    const history = await client
      .get('/document-sends')
      .qs({ type: 'estimate', documentId: e32.id })
      .bearerToken(token)
    history.assertStatus(200)
    assert.lengthOf(history.body().data.sends, 1)
    assert.equal(history.body().data.sends[0].user, 'Ana Admin')
  })

  test('sin proveedor de correo: error claro; si el envío falla queda registrado y no cambia nada', async ({
    client,
    assert,
  }) => {
    const { withEmail, e32 } = await seed()
    const token = await login(client, ADMIN_A)
    const body = {
      type: 'estimate',
      ids: [e32.id],
      recipients: [{ customerId: withEmail.id, to: 'pay@stand.test' }],
    }

    const previous = env.get('MAIL_MAILER')
    env.set('MAIL_MAILER', 'none')
    try {
      const setup = await client
        .post('/document-sends/setup')
        .bearerToken(token)
        .json({ type: 'estimate', ids: [e32.id] })
      assert.isFalse(setup.body().data.mail.canSend)
      const res = await client.post('/document-sends/email').bearerToken(token).json(body)
      res.assertStatus(409)
      assert.equal(res.body().errors[0].code, 'E_MAIL_NOT_CONFIGURED')
      assert.equal(res.body().errors[0].message, 'The company has not set up its sending email')
    } finally {
      env.set('MAIL_MAILER', previous as any)
    }

    const send = mail.send
    mail.send = (async () => {
      throw new Error('Brevo 401: Key not found')
    }) as any
    try {
      const res = await client.post('/document-sends/email').bearerToken(token).json(body)
      res.assertStatus(200)
      assert.equal(res.body().data.results[0].status, 'failed')
      assert.equal(res.body().data.results[0].error, 'Brevo 401: Key not found')
    } finally {
      mail.send = send
    }
    const after = await Estimate.findOrFail(e32.id)
    assert.equal(after.status, 'draft')
    assert.isNull(after.number)
    const row = await db.from('document_sends').first()
    assert.equal(row.status, 'failed')
    assert.equal(row.error, 'Brevo 401: Key not found')
  })

  test('WhatsApp: enlace wa.me por cliente con enlaces públicos al PDF; marcar como enviado', async ({
    client,
    assert,
  }) => {
    const { withEmail, noEmail, e31, e32, e40 } = await seed()
    const token = await login(client, ADMIN_A)
    const ids = [e31.id, e32.id, e40.id]

    const noPhone = await client
      .post('/document-sends/whatsapp')
      .bearerToken(token)
      .json({ type: 'estimate', ids })
    noPhone.assertStatus(422)
    assert.equal(noPhone.body().errors[0].code, 'E_PHONE_REQUIRED')

    const res = await client
      .post('/document-sends/whatsapp')
      .bearerToken(token)
      .json({
        type: 'estimate',
        ids,
        phones: [{ customerId: noEmail.id, phone: '401 555 0199', saveToCustomer: true }],
      })
    res.assertStatus(200)
    const chats = res.body().data.chats
    assert.lengthOf(chats, 2)
    assert.equal(chats[0].phone, '+14015550101')
    assert.match(chats[0].url, /^https:\/\/wa\.me\/14015550101\?text=/)
    assert.include(chats[0].text, '#31, #BORR-0001')
    const urls = chats[0].text.match(/\/api\/public\/documents\/[\w-]+/g)
    assert.lengthOf(urls, 2)
    assert.equal((await Customer.findOrFail(noEmail.id)).phone, '+14015550199')
    assert.equal((await Estimate.findOrFail(e32.id)).status, 'draft')
    assert.equal((await db.from('document_sends').where('channel', 'whatsapp')).length, 2)

    // El PDF público se abre sin login
    const token1 = urls[0].split('/').pop()
    const pdf = await client.get(`/public/documents/${token1}`)
    pdf.assertStatus(200)
    assert.equal(pdf.header('content-type'), 'application/pdf')
    assert.equal(pdf.body().subarray(0, 4).toString(), '%PDF')

    // Solo se guarda el hash
    assert.isNull(await DocumentLink.findBy('token_hash', token1))

    const mark = await client
      .post('/estimates/mark-sent')
      .bearerToken(token)
      .json({ ids: [e31.id, e32.id] })
    mark.assertStatus(200)
    assert.deepEqual(
      mark.body().data.changed.map((c: any) => c.id),
      [e32.id]
    )
    assert.equal((await Estimate.findOrFail(e32.id)).status, 'sent')
    assert.equal(withEmail.id, chats[0].customerId)
  })

  test('enlace público: válido, caducado, revocado y de otra empresa', async ({
    client,
    assert,
  }) => {
    const { a, b, e31, foreign } = await seed()
    const token = await login(client, ADMIN_A)
    const tokenB = await login(client, ADMIN_B)
    const estimate = await Estimate.findOrFail(e31.id)

    const valid = await createDocumentLink('estimate', estimate, null)
    const tok = (u: string) => u.split('/').pop()!
    ;(await client.get(`/public/documents/${tok(valid.url)}`)).assertStatus(200)
    ;(await client.get('/public/documents/not-a-real-token-1234567890')).assertStatus(404)

    const expired = await createDocumentLink('estimate', estimate, null)
    expired.link.expiresAt = DateTime.now().minus({ minutes: 1 })
    await expired.link.save()
    const gone = await client.get(`/public/documents/${tok(expired.url)}`)
    gone.assertStatus(410)
    assert.equal(gone.body().errors[0].code, 'E_LINK_EXPIRED')

    // Revocar: solo la empresa dueña
    ;(
      await client.post(`/document-links/${valid.link.id}/revoke`).bearerToken(tokenB)
    ).assertStatus(404)
    ;(await client.post(`/document-links/${valid.link.id}/revoke`).bearerToken(token)).assertStatus(
      200
    )
    ;(await client.get(`/public/documents/${tok(valid.url)}`)).assertStatus(404)

    // Un enlace de la empresa B no sirve para un documento de la empresa A
    const cross = await createDocumentLink('estimate', estimate, null)
    cross.link.companyId = b.id
    await cross.link.save()
    ;(await client.get(`/public/documents/${tok(cross.url)}`)).assertStatus(404)
    assert.notEqual(a.id, b.id)

    // Historial con los enlaces y aislamiento entre empresas
    const history = await client
      .get('/document-sends')
      .qs({ type: 'estimate', documentId: e31.id })
      .bearerToken(token)
    assert.isAtLeast(history.body().data.links.length, 2)
    ;(
      await client
        .get('/document-sends')
        .qs({ type: 'estimate', documentId: e31.id })
        .bearerToken(tokenB)
    ).assertStatus(404)
    ;(
      await client
        .post('/document-sends/setup')
        .bearerToken(tokenB)
        .json({ type: 'estimate', ids: [e31.id] })
    ).assertStatus(404)
    ;(
      await client
        .post('/document-sends/setup')
        .bearerToken(token)
        .json({ type: 'estimate', ids: [e31.id, foreign.id] })
    ).assertStatus(404)
  })

  test('teléfonos: 10 dígitos se tratan como EE. UU. (+1)', ({ assert }) => {
    assert.equal(toE164Digits('(401) 555-0101'), '14015550101')
    assert.equal(toE164Digits('+34 600 111 222'), '34600111222')
    assert.isNull(toE164Digits('123'))
    assert.isNull(toE164Digits(null))
  })
})
