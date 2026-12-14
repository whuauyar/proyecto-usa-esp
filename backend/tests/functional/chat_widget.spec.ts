import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import limiter from '@adonisjs/limiter/services/main'
import Company from '#models/company'
import User from '#models/user'
import ContactRequest from '#models/contact_request'
import NewContactNotification from '#mails/new_contact_notification'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }
const CHAT = {
  name: 'Ana Visitante',
  email: 'ana@example.com',
  subject: 'Pintura exterior',
  message: 'Quiero pintar la fachada de mi casa',
  source: 'chat_widget',
  locale: 'es',
}

async function seed() {
  const a = await Company.create({
    name: 'Acme Painting',
    slug: 'acme',
    primaryColor: '#1F5C99',
    notificationEmail: 'leads@acme.test',
    defaultLocale: 'es', // el aviso por correo se comprueba en español
  })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  return { a, b }
}

const tokenFor = async (client: any, creds: typeof ADMIN_A) =>
  (await client.post('/auth/login').json(creds)).body().data.token as string

test.group('Panel de mensajes de la página pública', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    mail.fake()
    return () => mail.restore()
  })
  group.each.setup(() => limiter.clear(['memory']))

  test('guarda el mensaje con asunto y origen chat_widget y avisa por correo', async ({ client, assert }) => {
    const { a } = await seed()
    const fake = mail.fake()
    ;(await client.post('/public/companies/acme/contact').json(CHAT)).assertStatus(201)

    const [lead] = await ContactRequest.query().where('company_id', a.id)
    assert.equal(lead.source, 'chat_widget')
    assert.equal(lead.subject, 'Pintura exterior')
    assert.isNull(lead.phone)
    fake.mails.assertSent(NewContactNotification, (m) => {
      const msg = m.message.toJSON().message
      return String(msg.subject).includes('Pintura exterior') && String(msg.html).includes('Panel de mensajes')
    })

    // El formulario "Pide tu cotización" sigue igual y queda como quote_form
    const quote = { name: 'Bob', email: 'bob@example.com', message: 'Necesito una cotización', locale: 'en' }
    ;(await client.post('/public/companies/acme/contact').json(quote)).assertStatus(201)
    const bob = await ContactRequest.findByOrFail('email', 'bob@example.com')
    assert.equal(bob.source, 'quote_form')
    assert.isNull(bob.subject)
  })

  test('valida los campos obligatorios (el asunto solo en el panel)', async ({ client, assert }) => {
    await seed()
    const empty = await client.post('/public/companies/acme/contact').json({ source: 'chat_widget' })
    empty.assertStatus(422)
    const fields = empty.body().errors.map((e: any) => e.field)
    for (const f of ['name', 'email', 'message', 'subject']) assert.include(fields, f)

    const noSubject = await client.post('/public/companies/acme/contact').json({ ...CHAT, subject: undefined })
    noSubject.assertStatus(422)
    assert.deepEqual(noSubject.body().errors.map((e: any) => e.field), ['subject'])

    const badEmail = await client.post('/public/companies/acme/contact').json({ ...CHAT, email: 'no-es-correo' })
    assert.equal(badEmail.body().errors[0].field, 'email')
    const badSource = await client.post('/public/companies/acme/contact').json({ ...CHAT, source: 'otro' })
    assert.equal(badSource.body().errors[0].field, 'source')

    // honeypot: responde 201 pero no guarda
    ;(await client.post('/public/companies/acme/contact').json({ ...CHAT, website: 'http://spam' })).assertStatus(201)
    assert.lengthOf(await ContactRequest.all(), 0)
  })

  test('Contactos filtra por origen y solo muestra los de la empresa', async ({ client, assert }) => {
    await seed()
    await client.post('/public/companies/acme/contact').json(CHAT)
    await client.post('/public/companies/acme/contact').json({ name: 'Bob', email: 'bob@example.com', message: 'Cotización por favor' })
    await client.post('/public/companies/blue/contact').json({ ...CHAT, email: 'otra@example.com' })

    const token = await tokenFor(client, ADMIN_A)
    const all = (await client.get('/contacts').bearerToken(token)).body().data
    assert.lengthOf(all, 2)
    const chat = (await client.get('/contacts').qs({ source: 'chat_widget' }).bearerToken(token)).body().data
    assert.deepEqual(chat.map((c: any) => [c.email, c.source, c.subject]), [['ana@example.com', 'chat_widget', 'Pintura exterior']])
    const quote = (await client.get('/contacts').qs({ source: 'quote_form' }).bearerToken(token)).body().data
    assert.deepEqual(quote.map((c: any) => c.email), ['bob@example.com'])
  })

  test('el saludo es configurable por empresa y se publica en es/en', async ({ client, assert }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    ;(await client.patch('/company/hero').bearerToken(token).json({ chatGreetingEs: '¡Hola! Escríbenos', chatGreetingEn: '' })).assertStatus(200)
    const pub = (await client.get('/public/companies/acme')).body().data
    assert.deepEqual(pub.chatGreeting, { es: '¡Hola! Escríbenos', en: null })
  })
})
