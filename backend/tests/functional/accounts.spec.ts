import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import limiter from '@adonisjs/limiter/services/main'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Company from '#models/company'
import User from '#models/user'
import PasswordResetMail from '#mails/password_reset_mail'
import { createResetToken } from '#services/account_service'

const SUPER = { email: 'super@test.local', password: 'Secret12345!' }
const ADMIN = { email: 'admin@acme.test', password: 'Secret12345!' }
const OTHER = { email: 'other@acme.test', password: 'Secret12345!' }
const NEW_PASS = 'BrandNewPass#2026'

async function seed() {
  const company = await Company.create({ name: 'Acme', slug: 'acme-acc', primaryColor: '#1F5C99' })
  const superadmin = await User.create({
    ...SUPER,
    fullName: 'Super',
    role: 'superadmin',
    companyId: null,
  })
  const admin = await User.create({
    ...ADMIN,
    fullName: 'Admin A',
    role: 'company_admin',
    companyId: company.id,
  })
  const other = await User.create({
    ...OTHER,
    fullName: 'Admin B',
    role: 'company_admin',
    companyId: company.id,
  })
  return { company, superadmin, admin, other }
}

const login = async (client: any, creds: { email: string; password: string }) =>
  (await client.post('/auth/login').json(creds)).body().data?.token as string

const tokensOf = async (userId: number) =>
  Number((await db.from('auth_access_tokens').where('tokenable_id', userId).count('* as n'))[0].n)

test.group('Cuentas: admins gestionados por el superadmin', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('un company_admin no puede gestionar admins ni superadmins', async ({ client }) => {
    const { company, other } = await seed()
    const token = await login(client, ADMIN)
    ;(await client.get(`/admin/companies/${company.id}/users`).bearerToken(token)).assertStatus(403)
    ;(
      await client
        .post(`/admin/companies/${company.id}/users/${other.id}/password`)
        .bearerToken(token)
        .json({ generate: true })
    ).assertStatus(403)
    ;(await client.get('/admin/superadmins').bearerToken(token)).assertStatus(403)
  })

  test('el superadmin edita el correo de un admin y se cierran sus sesiones', async ({
    client,
    assert,
  }) => {
    const { company, admin } = await seed()
    const adminToken = await login(client, ADMIN)
    const token = await login(client, SUPER)
    const res = await client
      .patch(`/admin/companies/${company.id}/users/${admin.id}`)
      .bearerToken(token)
      .json({ email: 'NEW@acme.test', fullName: 'Admin Renamed' })
    res.assertStatus(200)
    assert.equal(res.body().data.email, 'new@acme.test')
    assert.equal(await tokensOf(admin.id), 0)
    ;(await client.get('/auth/me').bearerToken(adminToken)).assertStatus(401)
  })

  test('establecer contraseña: escrita con confirmación o generada (se muestra una vez)', async ({
    client,
    assert,
  }) => {
    const { company, admin } = await seed()
    await login(client, ADMIN)
    const token = await login(client, SUPER)
    const base = `/admin/companies/${company.id}/users/${admin.id}/password`

    const mismatch = await client
      .post(base)
      .bearerToken(token)
      .json({ password: NEW_PASS, passwordConfirmation: 'nope-nope-nope' })
    mismatch.assertStatus(422)
    const short = await client
      .post(base)
      .bearerToken(token)
      .json({ password: 'short', passwordConfirmation: 'short' })
    short.assertStatus(422)
    const sameAsEmail = await client
      .post(base)
      .bearerToken(token)
      .json({ password: ADMIN.email, passwordConfirmation: ADMIN.email })
    sameAsEmail.assertStatus(422)
    assert.equal(sameAsEmail.body().errors[0].rule, 'passwordSameAsEmail')

    const typed = await client
      .post(base)
      .bearerToken(token)
      .json({ password: NEW_PASS, passwordConfirmation: NEW_PASS })
    typed.assertStatus(200)
    assert.isNull(typed.body().data.generatedPassword)
    assert.equal(await tokensOf(admin.id), 0)
    ;(
      await client.post('/auth/login').json({ email: ADMIN.email, password: NEW_PASS })
    ).assertStatus(200)

    const generated = await client.post(base).bearerToken(token).json({ generate: true })
    generated.assertStatus(200)
    const pass = generated.body().data.generatedPassword
    assert.lengthOf(pass, 16)
    ;(await client.post('/auth/login').json({ email: ADMIN.email, password: pass })).assertStatus(
      200
    )
  })

  test('crear un admin con contraseña generada', async ({ client, assert }) => {
    const { company } = await seed()
    const token = await login(client, SUPER)
    const res = await client
      .post(`/admin/companies/${company.id}/users`)
      .bearerToken(token)
      .json({ fullName: 'New Admin', email: 'fresh@acme.test', generatePassword: true })
    res.assertStatus(201)
    const { user, generatedPassword } = res.body().data
    assert.equal(user.role, 'company_admin')
    assert.equal(user.locale, 'en')
    ;(
      await client
        .post('/auth/login')
        .json({ email: 'fresh@acme.test', password: generatedPassword })
    ).assertStatus(200)
  })

  test('el superadmin no puede desactivarse ni eliminarse a sí mismo', async ({
    client,
    assert,
  }) => {
    const { superadmin } = await seed()
    const token = await login(client, SUPER)
    const off = await client
      .patch(`/admin/superadmins/${superadmin.id}`)
      .bearerToken(token)
      .json({ isActive: false })
    off.assertStatus(400)
    assert.equal(off.body().errors[0].code, 'E_CANNOT_CHANGE_SELF')
    ;(await client.delete(`/admin/superadmins/${superadmin.id}`).bearerToken(token)).assertStatus(
      400
    )
  })

  test('gestiona otros superadmins y siempre queda uno activo', async ({ client, assert }) => {
    const { superadmin } = await seed()
    const token = await login(client, SUPER)
    const created = await client.post('/admin/superadmins').bearerToken(token).json({
      fullName: 'Second',
      email: 'second@test.local',
      password: NEW_PASS,
      passwordConfirmation: NEW_PASS,
    })
    created.assertStatus(201)
    const second = created.body().data.user
    assert.equal(second.role, 'superadmin')

    const list = await client.get('/admin/superadmins').bearerToken(token)
    assert.lengthOf(list.body().data, 2)

    // El segundo desactiva al primero; luego no puede desactivarse a sí mismo (sería el último)
    const token2 = await login(client, { email: 'second@test.local', password: NEW_PASS })
    // Su contraseña la puso otro superadmin: es temporal y debe cambiarla antes de seguir
    ;(await client.get('/admin/superadmins').bearerToken(token2)).assertStatus(403)
    ;(
      await client.patch('/account/password').bearerToken(token2).json({
        currentPassword: NEW_PASS,
        password: 'Second#Own2026',
        passwordConfirmation: 'Second#Own2026',
      })
    ).assertStatus(200)
    ;(
      await client
        .patch(`/admin/superadmins/${superadmin.id}`)
        .bearerToken(token2)
        .json({ isActive: false })
    ).assertStatus(200)
    const self = await client.delete(`/admin/superadmins/${second.id}`).bearerToken(token2)
    self.assertStatus(400)
    // Los admins de empresa no aparecen en la lista de superadmins
    assert.isTrue(list.body().data.every((u: any) => u.role === 'superadmin'))
  })
})

test.group('Cuentas: Mi cuenta', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('cambiar la contraseña con la actual incorrecta falla', async ({ client, assert }) => {
    await seed()
    const token = await login(client, ADMIN)
    const res = await client.patch('/account/password').bearerToken(token).json({
      currentPassword: 'wrong-password',
      password: NEW_PASS,
      passwordConfirmation: NEW_PASS,
    })
    res.assertStatus(422)
    assert.equal(res.body().errors[0].field, 'currentPassword')
  })

  test('cambiar la contraseña cierra las otras sesiones y mantiene la actual', async ({
    client,
    assert,
  }) => {
    const { admin } = await seed()
    const oldSession = await login(client, ADMIN)
    const token = await login(client, ADMIN)
    const res = await client
      .patch('/account/password')
      .bearerToken(token)
      .json({ currentPassword: ADMIN.password, password: NEW_PASS, passwordConfirmation: NEW_PASS })
    res.assertStatus(200)
    assert.equal(await tokensOf(admin.id), 1)
    ;(await client.get('/auth/me').bearerToken(oldSession)).assertStatus(401)
    ;(await client.get('/auth/me').bearerToken(token)).assertStatus(200)
    ;(
      await client.post('/auth/login').json({ email: ADMIN.email, password: NEW_PASS })
    ).assertStatus(200)
  })

  test('cambiar el correo pide la contraseña actual; nombre e idioma sin contraseña', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await login(client, ADMIN)
    ;(
      await client
        .patch('/account/email')
        .bearerToken(token)
        .json({ email: 'me@acme.test', currentPassword: 'bad' })
    ).assertStatus(422)
    ;(
      await client
        .patch('/account/email')
        .bearerToken(token)
        .json({ email: OTHER.email, currentPassword: ADMIN.password })
    ).assertStatus(422)
    const ok = await client
      .patch('/account/email')
      .bearerToken(token)
      .json({ email: 'me@acme.test', currentPassword: ADMIN.password })
    ok.assertStatus(200)
    assert.equal(ok.body().data.email, 'me@acme.test')
    const profile = await client
      .patch('/account/profile')
      .bearerToken(token)
      .json({ fullName: 'Me Myself', locale: 'es' })
    assert.equal(profile.body().data.fullName, 'Me Myself')
    assert.equal(profile.body().data.locale, 'es')
  })
})

test.group('Cuentas: recuperar contraseña', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => limiter.clear(['memory']))
  group.each.setup(() => {
    mail.fake()
    return () => mail.restore()
  })

  /** Clave temporal del último correo enviado (texto plano: está sola en su línea) */
  const tempFrom = (fake: ReturnType<typeof mail.fake>) => {
    const sent = fake.mails.sent()
    const last = sent[sent.length - 1] as PasswordResetMail
    const text = String(last.message.toJSON().message.text)
    return text.split('\n').find((line) => /^[A-Za-z0-9]{12}$/.test(line))!
  }

  test('forgot responde igual exista o no el correo, y solo envía al que existe', async ({
    client,
    assert,
  }) => {
    await seed()
    const fake = mail.fake()
    const known = await client.post('/auth/forgot-password').json({ email: ADMIN.email })
    const unknown = await client.post('/auth/forgot-password').json({ email: 'ghost@acme.test' })
    known.assertStatus(200)
    unknown.assertStatus(200)
    assert.deepEqual(known.body(), unknown.body())
    await new Promise((r) => setTimeout(r, 50))
    fake.mails.assertSentCount(PasswordResetMail, 1)
    fake.mails.assertSent(PasswordResetMail, (m) => {
      const msg = m.message.toJSON().message
      return m.message.hasTo(ADMIN.email) && String(msg.html).includes('/login?email=')
    })
    const temp = tempFrom(fake)
    assert.lengthOf(temp, 12)
    // Solo se guarda el hash de la clave temporal
    const rows = await db.from('password_reset_tokens')
    assert.lengthOf(rows, 1)
    assert.lengthOf(rows[0].token_hash, 64)
    assert.notInclude(JSON.stringify(rows), temp)
    // Pedirla no bloquea la cuenta: la contraseña actual sigue valiendo
    ;(await client.post('/auth/login').json(ADMIN)).assertStatus(200)
  })

  test('entrar con la clave temporal obliga a poner la definitiva', async ({ client, assert }) => {
    const { admin } = await seed()
    const oldSession = await login(client, ADMIN)
    const temp = await createResetToken(admin)

    const res = await client.post('/auth/login').json({ email: ADMIN.email, password: temp })
    res.assertStatus(200)
    assert.isTrue(res.body().data.user.mustChangePassword)
    const token = res.body().data.token
    // Se cierran las otras sesiones y la contraseña anterior deja de valer
    ;(await client.get('/auth/me').bearerToken(oldSession)).assertStatus(401)
    ;(await client.post('/auth/login').json(ADMIN)).assertStatus(400)

    // Con la temporal solo se puede ver la sesión y cambiar la contraseña
    const me = await client.get('/auth/me').bearerToken(token)
    me.assertStatus(200)
    assert.isTrue(me.body().data.user.mustChangePassword)
    const blocked = await client.get('/company').bearerToken(token)
    blocked.assertStatus(403)
    assert.equal(blocked.body().errors[0].code, 'E_PASSWORD_CHANGE_REQUIRED')

    const same = await client
      .patch('/account/password')
      .bearerToken(token)
      .json({ currentPassword: temp, password: temp, passwordConfirmation: temp })
    same.assertStatus(422)
    assert.equal(same.body().errors[0].rule, 'passwordSameAsCurrent')

    const changed = await client
      .patch('/account/password')
      .bearerToken(token)
      .json({ currentPassword: temp, password: NEW_PASS, passwordConfirmation: NEW_PASS })
    changed.assertStatus(200)
    ;(await client.get('/company').bearerToken(token)).assertStatus(200)
    const after = await client.post('/auth/login').json({ email: ADMIN.email, password: NEW_PASS })
    after.assertStatus(200)
    assert.isFalse(after.body().data.user.mustChangePassword)
  })

  test('la clave temporal sirve una sola vez, solo para su correo y caduca', async ({
    client,
    assert,
  }) => {
    const { admin, other } = await seed()
    const temp = await createResetToken(admin)
    // No sirve para otro usuario
    ;(await client.post('/auth/login').json({ email: OTHER.email, password: temp })).assertStatus(
      400
    )
    assert.equal((await User.findOrFail(other.id)).mustChangePassword, false)

    // Caducada
    await db
      .from('password_reset_tokens')
      .where('user_id', admin.id)
      .update({ expires_at: DateTime.now().minus({ minutes: 1 }).toJSDate() })
    ;(await client.post('/auth/login').json({ email: ADMIN.email, password: temp })).assertStatus(
      400
    )
    ;(await client.post('/auth/login').json(ADMIN)).assertStatus(200)

    // Pedir otra anula la anterior
    const first = await createResetToken(admin)
    const second = await createResetToken(admin)
    ;(await client.post('/auth/login').json({ email: ADMIN.email, password: first })).assertStatus(
      400
    )
    ;(await client.post('/auth/login').json({ email: ADMIN.email, password: second })).assertStatus(
      200
    )
    assert.lengthOf(await db.from('password_reset_tokens').where('user_id', admin.id), 0)
  })

  test('canjear la temporal en /reset-password: pone la definitiva y cierra sesiones', async ({
    client,
    assert,
  }) => {
    const { admin } = await seed()
    await login(client, ADMIN)
    const token = await createResetToken(admin)
    const res = await client
      .post('/auth/reset-password')
      .json({ token: ` ${token} `, password: NEW_PASS, passwordConfirmation: NEW_PASS })
    res.assertStatus(200)
    assert.equal(await tokensOf(admin.id), 0)
    const ok = await client.post('/auth/login').json({ email: ADMIN.email, password: NEW_PASS })
    ok.assertStatus(200)
    assert.isFalse(ok.body().data.user.mustChangePassword)

    const again = await client
      .post('/auth/reset-password')
      .json({ token, password: 'Another#Pass2026', passwordConfirmation: 'Another#Pass2026' })
    again.assertStatus(400)
    assert.equal(again.body().errors[0].code, 'E_RESET_TOKEN_INVALID')
  })

  test('el superadmin pone una clave temporal y se la envía por correo', async ({
    client,
    assert,
  }) => {
    const { company, admin, superadmin } = await seed()
    const fake = mail.fake()
    const token = await login(client, SUPER)
    const res = await client
      .post(`/admin/companies/${company.id}/users/${admin.id}/password`)
      .bearerToken(token)
      .json({ generate: true, sendEmail: true })
    res.assertStatus(200)
    assert.isTrue(res.body().data.emailSent)
    const pass = res.body().data.generatedPassword
    fake.mails.assertSent(PasswordResetMail, (m) => {
      const text = String(m.message.toJSON().message.text)
      return m.message.hasTo(ADMIN.email) && text.includes(pass)
    })
    const entered = await client.post('/auth/login').json({ email: ADMIN.email, password: pass })
    assert.isTrue(entered.body().data.user.mustChangePassword)

    // Un admin nuevo también entra con cambio obligatorio
    const created = await client
      .post(`/admin/companies/${company.id}/users`)
      .bearerToken(token)
      .json({ fullName: 'New', email: 'new@acme.test', generatePassword: true, sendEmail: true })
    created.assertStatus(201)
    assert.isTrue(created.body().data.user.mustChangePassword)
    assert.isTrue(created.body().data.emailSent)

    // Cambiar la suya propia no la vuelve temporal
    const own = await client
      .post(`/admin/superadmins/${superadmin.id}/password`)
      .bearerToken(token)
      .json({ password: NEW_PASS, passwordConfirmation: NEW_PASS })
    own.assertStatus(200)
    assert.isFalse((await User.findOrFail(superadmin.id)).mustChangePassword)
  })

  test('límite: 3 por hora por correo', async ({ client }) => {
    await seed()
    for (let i = 0; i < 3; i++) {
      ;(await client.post('/auth/forgot-password').json({ email: ADMIN.email })).assertStatus(200)
    }
    ;(await client.post('/auth/forgot-password').json({ email: ADMIN.email })).assertStatus(429)
  })
})
