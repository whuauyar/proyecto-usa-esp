import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import Company from '#models/company'
import User from '#models/user'
import { BrevoTransport, toAddresses } from '#mails/brevo_transport'

const SUPER = { email: 'super@test.local', password: 'Secret12345!' }
const ADMIN = { email: 'admin@acme.test', password: 'Secret12345!' }

async function seed() {
  const company = await Company.create({ name: 'Acme', slug: 'acme-mail', primaryColor: '#1F5C99' })
  await User.create({ ...SUPER, fullName: 'Super', role: 'superadmin', companyId: null })
  await User.create({ ...ADMIN, fullName: 'Admin', role: 'company_admin', companyId: company.id })
}

const login = async (client: any, who: typeof SUPER) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

test.group('Correo: Brevo', () => {
  test('toAddresses entiende los formatos de nodemailer', ({ assert }) => {
    assert.deepEqual(toAddresses('Ana <ana@x.com>, bob@x.com'), [
      { email: 'ana@x.com', name: 'Ana' },
      { email: 'bob@x.com' },
    ])
    assert.deepEqual(toAddresses([{ address: 'c@x.com', name: 'C' }]), [
      { email: 'c@x.com', name: 'C' },
    ])
    assert.deepEqual(toAddresses(undefined), [])
  })

  test('envía por la API v3 con la clave y muestra el error real de Brevo', async ({ assert }) => {
    const calls: { url: string; init: any }[] = []
    const original = globalThis.fetch
    let reply = new Response(JSON.stringify({ messageId: '<abc@brevo>' }), { status: 201 })
    globalThis.fetch = (async (url: string, init: any) => {
      calls.push({ url, init })
      return reply
    }) as any
    try {
      const transport = new BrevoTransport('key-123')
      const message = {
        from: { address: 'me@gmail.com', name: 'BBB' },
        to: ['client@x.com'],
        replyTo: 'Visitor <v@x.com>',
        subject: 'Hello',
        html: '<p>Hi</p>',
        text: 'Hi',
      }
      const result = await transport.send(message as any)
      assert.equal(result.messageId, '<abc@brevo>')
      assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email')
      assert.equal(calls[0].init.headers['api-key'], 'key-123')
      const body = JSON.parse(calls[0].init.body)
      assert.deepEqual(body.sender, { email: 'me@gmail.com', name: 'BBB' })
      assert.deepEqual(body.to, [{ email: 'client@x.com' }])
      assert.deepEqual(body.replyTo, { email: 'v@x.com', name: 'Visitor' })
      assert.equal(body.htmlContent, '<p>Hi</p>')

      reply = new Response(JSON.stringify({ code: 'unauthorized', message: 'Key not found' }), {
        status: 401,
      })
      await assert.rejects(() => transport.send(message as any), /Brevo 401: Key not found/)
      await assert.rejects(() => new BrevoTransport('').send(message as any), /BREVO_API_KEY/)
    } finally {
      globalThis.fetch = original
    }
  })
})

test.group('Correo: tarjeta "Email delivery" del superadmin', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('solo el superadmin ve el estado; no muestra claves', async ({ client, assert }) => {
    await seed()
    ;(
      await client.get('/admin/email-delivery').bearerToken(await login(client, ADMIN))
    ).assertStatus(403)
    const res = await client.get('/admin/email-delivery').bearerToken(await login(client, SUPER))
    res.assertStatus(200)
    assert.equal(res.body().data.provider, 'file')
    assert.isFalse(res.body().data.sendsRealEmail)
    assert.notInclude(JSON.stringify(res.body()), 'key')
  })

  test('el correo de prueba va al usuario conectado; un fallo devuelve el error real', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await login(client, SUPER)
    const fake = mail.fake()
    const ok = await client.post('/admin/email-delivery/test').bearerToken(token)
    ok.assertStatus(200)
    assert.equal(ok.body().data.to, SUPER.email)
    assert.equal(fake.mails.sent().length, 1)
    mail.restore()

    const send = mail.send
    mail.send = (async () => {
      throw new Error('Brevo 401: Key not found')
    }) as any
    try {
      const bad = await client.post('/admin/email-delivery/test').bearerToken(token)
      bad.assertStatus(502)
      assert.equal(bad.body().errors[0].message, 'Brevo 401: Key not found')
    } finally {
      mail.send = send
    }
  })
})
