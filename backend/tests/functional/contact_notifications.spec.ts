import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import limiter from '@adonisjs/limiter/services/main'
import Company from '#models/company'
import User from '#models/user'
import ContactRequest from '#models/contact_request'
import NewContactNotification from '#mails/new_contact_notification'

const ADMIN = { email: 'a@acme.test', password: 'Secret123!' }
const SUPER = { email: 'root@local.test', password: 'Secret123!' }
const CHAT = {
  name: 'Ana Visitante',
  email: 'ana@example.com',
  phone: '401-555-0101',
  interest: 'Pintura exterior',
  subject: 'Fachada',
  message: 'Quiero pintar la fachada\nde mi casa',
  source: 'chat_widget',
  locale: 'es',
}

async function seed(attrs: Partial<Company> = {}) {
  const company = await Company.create({
    name: 'Acme Painting',
    slug: 'acme',
    primaryColor: '#1F5C99',
    defaultLocale: 'es',
    ...attrs,
  })
  await User.create({ ...ADMIN, fullName: 'A', role: 'company_admin', companyId: company.id })
  await User.create({ ...SUPER, fullName: 'Root', role: 'superadmin', companyId: null })
  return company
}
const login = async (client: any, creds = ADMIN) => (await client.post('/auth/login').json(creds)).body().data.token as string
const json = (m: any) => m.message.toJSON().message

test.group('Avisos de contacto por correo', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    mail.fake()
    return () => mail.restore()
  })
  group.each.setup(() => limiter.clear(['memory']))

  test('el panel guarda el servicio de interés y el correo lleva destinatarios, reply-to y contenido', async ({ client, assert }) => {
    await seed({ notificationEmail: 'avisos@acme.test, jefe@acme.test', timezone: 'America/New_York' })
    const fake = mail.fake()
    ;(await client.post('/public/companies/acme/contact').json(CHAT)).assertStatus(201)

    const lead = await ContactRequest.firstOrFail()
    assert.equal(lead.interest, 'Pintura exterior')
    assert.equal(lead.source, 'chat_widget')
    assert.isNotNull(lead.notifiedAt)
    assert.isNull(lead.notifyError)

    fake.mails.assertSentCount(1)
    fake.mails.assertSent(NewContactNotification, (m) => {
      const msg = json(m)
      const to = (msg.to as any[]).map((a) => a.address ?? a)
      const replyTo = (Array.isArray(msg.replyTo) ? msg.replyTo[0] : msg.replyTo) as any
      const html = String(msg.html)
      const text = String(msg.text)
      return (
        to.join(',') === 'avisos@acme.test,jefe@acme.test' &&
        (replyTo.address ?? replyTo) === 'ana@example.com' &&
        msg.subject === '[Acme Painting] Nuevo mensaje: Fachada' &&
        ['Panel de mensajes', 'Ana Visitante', 'ana@example.com', '401-555-0101', 'Pintura exterior', 'Fachada', 'de mi casa', `/contacts?id=${lead.id}`, '#1F5C99'].every((s) => html.includes(s)) &&
        text.includes('Servicio de interés: Pintura exterior') &&
        // fecha en hora de la empresa (EST en diciembre)
        /\d\d:\d\d (EST|GMT-5|UTC-5)\b/.test(text)
      )
    })
  })

  test('sin asunto, el asunto del correo usa el servicio de interés', async ({ client }) => {
    await seed({ notificationEmail: 'avisos@acme.test' })
    const fake = mail.fake()
    const { subject, source, ...quote } = CHAT
    await client.post('/public/companies/acme/contact').json(quote)
    fake.mails.assertSent(NewContactNotification, (m) => json(m).subject === '[Acme Painting] Nuevo mensaje: Pintura exterior')
  })

  test('sin correo de avisos ni correo de empresa no se envía nada, pero el contacto se guarda', async ({ client, assert }) => {
    await seed({ notificationEmail: null, email: null })
    const fake = mail.fake()
    ;(await client.post('/public/companies/acme/contact').json(CHAT)).assertStatus(201)
    fake.mails.assertNoneSent()
    const lead = await ContactRequest.firstOrFail()
    assert.isNull(lead.notifiedAt)
    assert.equal(lead.subject, 'Fachada')
  })

  test('el correo de avisos acepta hasta 3 correos y valida cada uno (empresa y superadmin)', async ({ client, assert }) => {
    const company = await seed()
    const token = await login(client)
    const patch = (body: object) => client.patch('/company/settings').bearerToken(token).json(body)

    const ok = await patch({ notificationEmail: ' Uno@Acme.test ; dos@acme.test,, tres@acme.test ', timezone: 'Europe/Madrid' })
    ok.assertStatus(200)
    await company.refresh()
    assert.equal(company.notificationEmail, 'uno@acme.test, dos@acme.test, tres@acme.test')
    assert.equal(company.timezone, 'Europe/Madrid')

    const four = await patch({ notificationEmail: 'a@x.com, b@x.com, c@x.com, d@x.com' })
    four.assertStatus(422)
    assert.equal(four.body().errors[0].rule, 'notificationEmailsMax')
    const bad = await patch({ notificationEmail: 'bien@acme.test, mal-correo' })
    bad.assertStatus(422)
    assert.include(bad.body().errors[0].message, 'mal-correo')
    ;(await patch({ timezone: 'Marte/Base' })).assertStatus(422)

    // vacío = sin correo de avisos
    ;(await patch({ notificationEmail: '' })).assertStatus(200)
    await company.refresh()
    assert.isNull(company.notificationEmail)

    // El superadmin edita el mismo dato desde la ficha de la empresa
    const root = await login(client, SUPER)
    const adm = await client.patch(`/admin/companies/${company.id}`).bearerToken(root).json({ notificationEmail: 'x@acme.test,y@acme.test' })
    adm.assertStatus(200)
    await company.refresh()
    assert.equal(company.notificationEmail, 'x@acme.test, y@acme.test')
    ;(await client.patch(`/admin/companies/${company.id}`).bearerToken(root).json({ notificationEmail: 'nope' })).assertStatus(422)
  })

  test('Contactos muestra el estado del aviso', async ({ client, assert }) => {
    await seed({ notificationEmail: 'avisos@acme.test' })
    await client.post('/public/companies/acme/contact').json(CHAT)
    const token = await login(client)
    const [c] = (await client.get('/contacts').bearerToken(token)).body().data
    assert.equal(c.interest, 'Pintura exterior')
    assert.isString(c.notifiedAt)
    assert.isNull(c.notifyError)
  })

  test('la bandeja /dev/mails existe fuera de producción y no permite rutas raras', async ({ client }) => {
    ;(await client.get('/dev/mails')).assertStatus(200)
    ;(await client.get('/dev/mails/..%2F..%2F.env')).assertStatus(404)
  })
})
