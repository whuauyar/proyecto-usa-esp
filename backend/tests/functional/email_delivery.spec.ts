import { test } from '@japa/runner'
import { BrevoTransport, toAddresses } from '#mails/brevo_transport'
import { resolveFromAddress, smtpOptions } from '#mails/smtp_options'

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

test.group('Correo: SMTP', () => {
  test('587 usa STARTTLS obligatorio y 465 TLS directo, con tiempos de espera cortos', ({ assert }) => {
    const gmail = smtpOptions({
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: 587,
      SMTP_USER: 'bbb@gmail.com',
      SMTP_PASSWORD: 'app-pass',
    })
    assert.include(gmail, { host: 'smtp.gmail.com', port: 587, secure: false, requireTLS: true })
    assert.deepEqual(gmail.auth, { type: 'login', user: 'bbb@gmail.com', pass: 'app-pass' })
    assert.isAtMost(gmail.connectionTimeout, 15_000)

    assert.include(smtpOptions({ SMTP_HOST: 'smtp.zoho.com', SMTP_PORT: 465 }), {
      secure: true,
      requireTLS: false,
    })
    assert.include(smtpOptions({ SMTP_HOST: 'x', SMTP_PORT: 2525, SMTP_SECURE: true }), {
      secure: true,
    })
    assert.notProperty(smtpOptions({ SMTP_HOST: 'x' }), 'auth')
    assert.equal(smtpOptions({}).port, 587)
  })

  test('sin MAIL_FROM_ADDRESS, SMTP usa la cuenta autenticada como remitente', ({ assert }) => {
    assert.equal(resolveFromAddress('smtp', { SMTP_USER: 'bbb@gmail.com' }), 'bbb@gmail.com')
    assert.equal(
      resolveFromAddress('smtp', { SMTP_USER: 'bbb@gmail.com', MAIL_FROM_ADDRESS: 'a@b.com' }),
      'a@b.com'
    )
    assert.isNull(resolveFromAddress('smtp', { SMTP_USER: 'apikey' }))
    assert.isNull(resolveFromAddress('brevo', { SMTP_USER: 'bbb@gmail.com' }))
  })
})
