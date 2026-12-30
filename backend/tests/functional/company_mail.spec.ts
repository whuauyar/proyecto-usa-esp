import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import nodemailer from 'nodemailer'
import { DateTime } from 'luxon'
import env from '#start/env'
import Company from '#models/company'
import CompanyMailSetting from '#models/company_mail_setting'
import Customer from '#models/customer'
import Estimate from '#models/estimate'
import Job from '#models/job'
import User from '#models/user'
import { isInternalAddress } from '#services/company_mailer'

const PASSWORD = 'Secret12345!'
const GMAIL = {
  fromAddress: 'acme@gmail.com',
  fromName: 'Acme Painting',
  host: 'smtp.gmail.com',
  port: 587,
  username: 'acme@gmail.com',
  password: 'abcd efgh ijkl mnop',
}

async function seed() {
  const a = await Company.create({
    name: 'Acme',
    slug: 'acme-mail-a',
    primaryColor: '#1F5C99',
    email: 'office@acme.test',
  })
  const b = await Company.create({
    name: 'Blue',
    slug: 'blue-mail-b',
    primaryColor: '#1F5C99',
    email: 'office@blue.test',
  })
  const user = (email: string, role: 'superadmin' | 'company_admin', companyId: number | null) =>
    User.create({ email, password: PASSWORD, fullName: email, role, companyId })
  await user('super@mail.test', 'superadmin', null)
  await user('a@mail.test', 'company_admin', a.id)
  await user('b@mail.test', 'company_admin', b.id)
  const customer = await Customer.create({ companyId: a.id, name: 'Stand', email: 'pay@stand.test' })
  const job = await Job.create({ companyId: a.id, customerId: customer.id, name: 'Elm' })
  const estimate = await Estimate.create({
    companyId: a.id,
    customerId: customer.id,
    jobId: job.id,
    number: 31,
    issueDate: DateTime.fromISO('2026-12-01'),
    status: 'approved',
    subtotal: 100,
    total: 100,
  })
  return { a, b, customer, estimate }
}

const login = async (client: any, email: string) =>
  (await client.post('/auth/login').json({ email, password: PASSWORD })).body().data.token as string

/** Sustituye la conexión SMTP: guarda con qué cuenta se conecta y qué envía */
function fakeSmtp() {
  const original = nodemailer.createTransport
  const calls = { verified: [] as any[], sent: [] as { account: any; message: any }[] }
  const state = { calls, error: null as Error | null, restore }
  function restore() {
    ;(nodemailer as any).createTransport = original
  }
  ;(nodemailer as any).createTransport = (account: any) => ({
    verify: async () => {
      if (state.error) throw state.error
      calls.verified.push(account)
      return true
    },
    sendMail: async (message: any) => {
      if (state.error) throw state.error
      calls.sent.push({ account, message })
      return { messageId: '<1@test>', envelope: {} }
    },
    close() {},
  })
  return state
}

test.group('Correo por empresa', (group) => {
  let smtp: ReturnType<typeof fakeSmtp>
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    smtp = fakeSmtp()
    return () => smtp.restore()
  })

  test('el admin guarda la cuenta: se comprueba, se cifra y la contraseña no se devuelve', async ({
    client,
    assert,
  }) => {
    const { a, b } = await seed()
    const token = await login(client, 'a@mail.test')
    const empty = await client.get('/company/mail').bearerToken(token)
    assert.isNull(empty.body().data.settings)

    const res = await client.put('/company/mail').bearerToken(token).json(GMAIL)
    res.assertStatus(200)
    assert.equal(smtp.calls.verified[0].auth.pass, 'abcdefghijklmnop')
    assert.isTrue(res.body().data.settings.hasPassword)
    assert.notInclude(JSON.stringify(res.body()), 'abcd')

    const row = await db.from('company_mail_settings').where('company_id', a.id).firstOrFail()
    assert.notInclude(row.password_encrypted, 'abcdefghijklmnop')
    const saved = await CompanyMailSetting.findByOrFail('company_id', a.id)
    assert.equal(saved.password, 'abcdefghijklmnop')

    // La otra empresa no ve nada, y el superadmin gestiona cualquiera
    const other = await client.get('/company/mail').bearerToken(await login(client, 'b@mail.test'))
    assert.isNull(other.body().data.settings)
    const sup = await login(client, 'super@mail.test')
    const viaAdmin = await client.get(`/admin/companies/${a.id}/mail`).bearerToken(sup)
    assert.equal(viaAdmin.body().data.settings.fromAddress, 'acme@gmail.com')
    ;(await client.get(`/admin/companies/${b.id}/mail`).bearerToken(token)).assertStatus(403)
  })

  test('si el servidor rechaza la cuenta no se guarda y se muestra el motivo', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await login(client, 'a@mail.test')
    smtp.error = Object.assign(new Error('535 Username and Password not accepted'), {
      code: 'EAUTH',
    })
    const res = await client.put('/company/mail').bearerToken(token).json(GMAIL)
    res.assertStatus(422)
    assert.equal(res.body().errors[0].code, 'E_SMTP_AUTH')
    assert.include(res.body().errors[0].message, '535')
    assert.isNull(await CompanyMailSetting.first())
  })

  test('contraseña vacía conserva la guardada, salvo si cambia la cuenta o el servidor', async ({
    client,
    assert,
  }) => {
    const { a } = await seed()
    const token = await login(client, 'a@mail.test')
    await client.put('/company/mail').bearerToken(token).json(GMAIL)
    const save = (changes: object) =>
      client.put('/company/mail').bearerToken(token).json({ ...GMAIL, password: '', ...changes })

    ;(await save({ fromName: 'New name' })).assertStatus(200)
    const saved = await CompanyMailSetting.findByOrFail('company_id', a.id)
    assert.equal(saved.fromName, 'New name')
    assert.equal(saved.password, 'abcdefghijklmnop')

    for (const changes of [{ host: 'smtp.other.com' }, { port: 465 }, { username: 'x@gmail.com' }]) {
      const res = await save(changes)
      res.assertStatus(422)
      assert.equal(res.body().errors[0].field, 'password')
    }
    assert.equal(smtp.calls.verified.length, 2)
  })

  test('conserva el proveedor elegido y los datos del servidor', async ({ client, assert }) => {
    await seed()
    const token = await login(client, 'a@mail.test')
    const { password: _, ...visible } = { ...GMAIL, provider: 'other' }
    const saved = await client.put('/company/mail').bearerToken(token).json({ ...GMAIL, provider: 'other' })
    assert.containSubset(saved.body().data.settings, visible)
    const reopened = await client.get('/company/mail').bearerToken(token)
    assert.containSubset(reopened.body().data.settings, visible)
  })

  test('la contraseña temporal sale desde la cuenta de la empresa del usuario', async ({
    client,
    assert,
  }) => {
    const { a, b } = await seed()
    await client.put('/company/mail').bearerToken(await login(client, 'a@mail.test')).json(GMAIL)
    const sup = await login(client, 'super@mail.test')
    const last = () => smtp.calls.sent.at(-1)!

    const created = await client
      .post(`/admin/companies/${a.id}/users`)
      .bearerToken(sup)
      .json({ fullName: 'Nuevo', email: 'nuevo@mail.test', generatePassword: true, sendEmail: true })
    created.assertStatus(201)
    const { emailSent, generatedPassword, user } = created.body().data
    assert.isTrue(emailSent)
    assert.equal(last().account.auth.user, 'acme@gmail.com')
    assert.include(JSON.stringify(last().message.to), 'nuevo@mail.test')
    assert.include(last().message.text, generatedPassword)

    const reset = await client
      .post(`/admin/companies/${a.id}/users/${user.id}/password`)
      .bearerToken(sup)
      .json({ generate: true, sendEmail: true })
    assert.isTrue(reset.body().data.emailSent)
    assert.include(last().message.text, reset.body().data.generatedPassword)

    // "Olvidé mi contraseña" se envía en segundo plano
    ;(await client.post('/auth/forgot-password').json({ email: 'a@mail.test' })).assertStatus(200)
    for (let i = 0; i < 40 && smtp.calls.sent.length < 3; i++)
      await new Promise((resolve) => setTimeout(resolve, 25))
    assert.lengthOf(smtp.calls.sent, 3)
    assert.include(JSON.stringify(last().message.to), 'a@mail.test')

    // Otra empresa: con su propia cuenta, no con la de Acme
    await client
      .put(`/admin/companies/${b.id}/mail`)
      .bearerToken(sup)
      .json({ ...GMAIL, fromAddress: 'blue@gmail.com', username: 'blue@gmail.com' })
    await client
      .post(`/admin/companies/${b.id}/users`)
      .bearerToken(sup)
      .json({ fullName: 'Otro', email: 'otro@mail.test', generatePassword: true, sendEmail: true })
    assert.equal(last().account.auth.user, 'blue@gmail.com')
  })

  test('sin correo configurado no se crea la cuenta ni se cambia la contraseña si se pidió enviarla', async ({
    client,
    assert,
  }) => {
    const { b } = await seed()
    const sup = await login(client, 'super@mail.test')
    const admin = await User.findByOrFail('email', 'b@mail.test')
    const nuevo = { fullName: 'Otro', email: 'otro@mail.test', generatePassword: true }
    const original = env.get('MAIL_MAILER')
    env.set('MAIL_MAILER', 'none')
    try {
      const mail = await client.get(`/admin/companies/${b.id}/mail`).bearerToken(sup)
      assert.isFalse(mail.body().data.canSend)

      const url = `/admin/companies/${b.id}/users`
      const created = await client.post(url).bearerToken(sup).json({ ...nuevo, sendEmail: true })
      created.assertStatus(409)
      assert.equal(created.body().errors[0].code, 'E_MAIL_NOT_CONFIGURED')
      assert.isNull(await User.findBy('email', nuevo.email))

      const changed = await client
        .post(`${url}/${admin.id}/password`)
        .bearerToken(sup)
        .json({ generate: true, sendEmail: true })
      changed.assertStatus(409)
      await login(client, 'b@mail.test')

      // Sin pedir el envío se puede crear igual
      ;(await client.post(url).bearerToken(sup).json(nuevo)).assertStatus(201)
    } finally {
      env.set('MAIL_MAILER', original)
    }
  })

  test('el nombre del remitente se edita también desde Editar empresa', async ({
    client,
    assert,
  }) => {
    const { a, b } = await seed()
    const sup = await login(client, 'super@mail.test')
    const edit = (id: number, body: object) =>
      client.patch(`/admin/companies/${id}`).bearerToken(sup).json(body)
    await client.put(`/admin/companies/${a.id}/mail`).bearerToken(sup).json(GMAIL)
    const saved = () => CompanyMailSetting.findByOrFail('company_id', a.id)

    ;(await edit(a.id, { mailFromName: 'Carlos - Acme' })).assertStatus(200)
    assert.equal((await saved()).fromName, 'Carlos - Acme')
    assert.equal((await saved()).password, 'abcdefghijklmnop')
    // Sin el campo no cambia; vacío vuelve al nombre de la empresa
    await edit(a.id, { phone: '401' })
    assert.equal((await saved()).fromName, 'Carlos - Acme')
    await edit(a.id, { mailFromName: null })
    assert.isNull((await saved()).fromName)

    // Empresa sin correo: se guarda lo demás y no se crea ninguna cuenta
    ;(await edit(b.id, { mailFromName: 'Nadie', phone: '402' })).assertStatus(200)
    assert.isNull(await CompanyMailSetting.findBy('company_id', b.id))
  })

  test('rechaza Hotmail/Outlook personal, puertos raros e IP o nombres internos', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await login(client, 'a@mail.test')
    const field = async (changes: object) => {
      const res = await client.put('/company/mail').bearerToken(token).json({ ...GMAIL, ...changes })
      res.assertStatus(422)
      return `${res.body().errors[0].field}:${res.body().errors[0].rule}`
    }
    assert.equal(await field({ fromAddress: 'x@hotmail.com' }), 'fromAddress:microsoftPersonal')
    assert.equal(await field({ port: 5432 }), 'port:in')
    assert.equal(await field({ host: '127.0.0.1' }), 'host:regex')
    assert.equal(await field({ host: 'localhost' }), 'host:regex')
    for (const ip of ['10.1.2.3', '127.0.0.1', '169.254.169.254', 'fd12::1', '::1', '::ffff:10.0.0.1'])
      assert.isTrue(isInternalAddress(ip), ip)
    for (const ip of ['142.250.1.108', '2607:f8b0::6c']) assert.isFalse(isInternalAddress(ip), ip)
  })

  test('los documentos y avisos salen con la cuenta de cada empresa', async ({ client, assert }) => {
    const { a, customer, estimate } = await seed()
    const token = await login(client, 'a@mail.test')
    await client.put('/company/mail').bearerToken(token).json(GMAIL)

    const res = await client
      .post('/document-sends/email')
      .bearerToken(token)
      .json({
        type: 'estimate',
        ids: [estimate.id],
        recipients: [{ customerId: customer.id, to: 'pay@stand.test' }],
      })
    res.assertStatus(200)
    assert.equal(res.body().data.results[0].status, 'sent')
    const [document] = smtp.calls.sent
    assert.equal(document.account.auth.user, 'acme@gmail.com')
    assert.deepEqual(document.message.from, { address: 'acme@gmail.com', name: 'Acme Painting' })
    assert.equal(document.message.attachments.length, 1)

    await client.post(`/public/companies/${a.slug}/contact`).json({
      name: 'Visitor',
      email: 'v@x.com',
      message: 'I need a quote please',
    })
    assert.equal(smtp.calls.sent.length, 2)
    assert.equal(smtp.calls.sent[1].account.auth.user, 'acme@gmail.com')

    const tested = await client.post('/company/mail/test').bearerToken(token)
    assert.equal(tested.body().data.to, 'a@mail.test')
    assert.equal(smtp.calls.sent.length, 3)
  })

  test('sin cuenta propia no se envía por la de la plataforma', async ({ client, assert }) => {
    const { customer, estimate } = await seed()
    const token = await login(client, 'a@mail.test')
    const previous = env.get('MAIL_MAILER')
    env.set('MAIL_MAILER', 'smtp')
    try {
      const setup = await client
        .post('/document-sends/setup')
        .bearerToken(token)
        .json({ type: 'estimate', ids: [estimate.id] })
      assert.isFalse(setup.body().data.mail.canSend)
      const res = await client
        .post('/document-sends/email')
        .bearerToken(token)
        .json({
          type: 'estimate',
          ids: [estimate.id],
          recipients: [{ customerId: customer.id, to: 'pay@stand.test' }],
        })
      res.assertStatus(409)
      assert.equal(res.body().errors[0].code, 'E_MAIL_NOT_CONFIGURED')
    } finally {
      env.set('MAIL_MAILER', previous as any)
    }
  })

  test('se puede quitar la cuenta', async ({ client, assert }) => {
    await seed()
    const token = await login(client, 'a@mail.test')
    await client.put('/company/mail').bearerToken(token).json(GMAIL)
    ;(await client.delete('/company/mail').bearerToken(token)).assertStatus(200)
    assert.isNull(await CompanyMailSetting.first())
    ;(await client.post('/company/mail/test').bearerToken(token)).assertStatus(409)
  })
})
