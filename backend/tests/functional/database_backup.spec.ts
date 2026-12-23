import { gunzipSync, gzipSync } from 'node:zlib'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import db from '@adonisjs/lucid/services/db'
import Company from '#models/company'
import Customer from '#models/customer'
import User from '#models/user'

const PASSWORD = 'Secret12345!'
const SUPER = 'super@backup.test'

async function seed() {
  const company = await Company.create({
    name: 'Ñandú "Paint" \\ Co\nLine 2',
    slug: 'backup-co',
    primaryColor: '#1F5C99',
  })
  const superadmin = await User.create({
    email: SUPER,
    password: PASSWORD,
    fullName: 'Super',
    role: 'superadmin',
    companyId: null,
  })
  await User.create({
    email: 'admin@backup.test',
    password: PASSWORD,
    fullName: 'Admin',
    role: 'company_admin',
    companyId: company.id,
  })
  const customer = await Customer.create({ companyId: company.id, name: 'Stand Corporation' })
  return { company, superadmin, customer }
}

const login = async (client: any, email = SUPER) =>
  (await client.post('/auth/login').json({ email, password: PASSWORD })).body().data.token as string

const download = async (client: any, token: string) => {
  const res = await client.get('/admin/database/backup').bearerToken(token)
  res.assertStatus(200)
  return Buffer.from(res.body())
}

const restore = (client: any, token: string, bytes: Buffer, currentPassword = PASSWORD) =>
  client
    .post('/admin/database/restore')
    .bearerToken(token)
    .file('file', bytes, { filename: 'backup.gz', contentType: 'application/octet-stream' })
    .field('currentPassword', currentPassword)

/** Estructura completa de la base: columnas, restricciones, índices y secuencias */
async function structure() {
  const { rows } = await db.rawQuery(`
    SELECT 'column' AS kind, table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '') AS def
      FROM information_schema.columns WHERE table_schema = 'public'
    UNION ALL SELECT 'constraint', conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid)
      FROM pg_constraint WHERE connamespace = 'public'::regnamespace
    UNION ALL SELECT 'index', indexdef FROM pg_indexes WHERE schemaname = 'public'
    UNION ALL SELECT 'sequence', sequencename FROM pg_sequences WHERE schemaname = 'public'
    ORDER BY 1, 2`)
  return rows.map((r: any) => `${r.kind}: ${r.def}`)
}

const stagingExists = async () =>
  (await db.rawQuery(`SELECT 1 FROM pg_namespace WHERE nspname = 'restore_staging'`)).rows.length > 0

// Sin transacción global: la restauración usa sus propias conexiones
test.group('Backup de la base de datos', (group) => {
  group.each.setup(async () => {
    drive.fake()
    const clean = await testUtils.db().truncate()
    return async () => {
      drive.restore()
      await clean()
    }
  })

  test('solo el superadmin puede descargar o restaurar', async ({ client }) => {
    await seed()
    const token = await login(client, 'admin@backup.test')
    ;(await client.get('/admin/database').bearerToken(token)).assertStatus(403)
    ;(await client.get('/admin/database/backup').bearerToken(token)).assertStatus(403)
    ;(await restore(client, token, Buffer.from('x'))).assertStatus(403)
    ;(await client.get('/admin/database/backup')).assertStatus(401)
  })

  test('el backup no lleva sesiones ni claves temporales', async ({ client, assert }) => {
    await seed()
    const text = gunzipSync(await download(client, await login(client))).toString()
    const header = JSON.parse(text.split('\n')[0])
    assert.include(Object.keys(header.tables), 'companies')
    assert.notInclude(Object.keys(header.tables), 'auth_access_tokens')
    assert.notInclude(Object.keys(header.tables), 'password_reset_tokens')
    assert.notInclude(text, '["auth_access_tokens"')
  })

  test('restaurar vuelve al estado del backup, guarda copia previa y cierra sesiones', async ({
    client,
    assert,
  }) => {
    const { company, customer } = await seed()
    let token = await login(client)
    const before = await structure()
    const original = await db.from('companies').where('id', company.id).first()
    const backup = await download(client, token)

    await customer.delete()
    await Customer.create({ companyId: company.id, name: 'Added later' })
    await db.from('companies').update({ name: 'Changed' })

    const inspected = await client
      .post('/admin/database/inspect')
      .bearerToken(token)
      .file('file', backup, { filename: 'backup.gz' })
    inspected.assertStatus(200)
    assert.equal(inspected.body().data.counts.customers, 1)
    assert.isTrue(inspected.body().data.includesYou)
    assert.equal((await Company.firstOrFail()).name, 'Changed')

    const res = await restore(client, token, backup)
    res.assertStatus(200)
    assert.deepEqual(await db.from('companies').where('id', company.id).first(), original)
    assert.deepEqual(
      (await Customer.all()).map((c) => c.name),
      ['Stand Corporation']
    )
    assert.deepEqual(await structure(), before)
    assert.isFalse(await stagingExists())
    ;(await client.get('/auth/me').bearerToken(token)).assertStatus(401)

    // Los id nuevos no chocan con los restaurados
    const next = await Customer.create({ companyId: company.id, name: 'Next' })
    assert.isAbove(next.id, customer.id)

    // La copia previa se descarga y permite deshacer
    token = await login(client)
    const status = await client.get('/admin/database').bearerToken(token)
    const [copy] = status.body().data.safetyCopies
    assert.equal(copy.name, res.body().data.safetyCopy)
    assert.isFalse(Number.isNaN(Date.parse(copy.createdAt)))
    const file = await client.get(`/admin/database/safety-copies/${copy.name}`).bearerToken(token)
    ;(await restore(client, token, Buffer.from(file.body()))).assertStatus(200)
    assert.equal((await Company.firstOrFail()).name, 'Changed')
    assert.equal((await Customer.firstOrFail()).name, 'Added later')
  })

  test('acepta el archivo ya descomprimido (Safari)', async ({ client, assert }) => {
    await seed()
    const token = await login(client)
    const backup = gunzipSync(await download(client, token))
    await db.from('companies').update({ name: 'Changed' })
    ;(await restore(client, token, backup)).assertStatus(200)
    assert.notEqual((await Company.firstOrFail()).name, 'Changed')
  })

  test('un backup antiguo recibe las migraciones que faltan', async ({ client, assert }) => {
    const { superadmin } = await seed()
    const token = await login(client)
    const before = await structure()
    const { password } = await db.from('users').where('id', superadmin.id).firstOrFail()
    const names = (await db.from('adonis_schema').select('name').orderBy('id')).map((m) => m.name)
    const now = new Date().toISOString()
    const lines = [
      {
        format: 'proyecto-usa-esp-backup',
        version: 1,
        createdAt: now,
        migrations: names.slice(0, 2),
        tables: {
          companies: ['id', 'name', 'slug', 'created_at'],
          users: ['id', 'full_name', 'email', 'password', 'role', 'is_active', 'created_at'],
        },
      },
      ['companies', { id: 7, name: 'Old', slug: 'old', created_at: now }],
      [
        'users',
        {
          id: 3,
          full_name: 'Super',
          email: SUPER,
          password,
          role: 'superadmin',
          is_active: true,
          created_at: now,
        },
      ],
      { end: true, rows: { companies: 1, users: 1 } },
    ]
    const bytes = gzipSync(lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
    ;(await restore(client, token, bytes)).assertStatus(200)
    assert.deepEqual(await structure(), before)
    assert.equal((await Company.firstOrFail()).id, 7)
    assert.isString(await login(client))
  })

  test('con un archivo no válido o contraseña incorrecta no cambia nada', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await login(client)
    const backup = await download(client, token)
    await db.from('companies').update({ name: 'Current' })
    const text = gunzipSync(backup).toString()
    const lines = text.trimEnd().split('\n')
    const edit = (change: (header: any) => void) => {
      const header = JSON.parse(lines[0])
      change(header)
      return gzipSync([JSON.stringify(header), ...lines.slice(1)].join('\n'))
    }

    const cases: [string, Buffer][] = [
      ['E_BACKUP_INVALID', Buffer.from('hello')],
      ['E_BACKUP_INVALID', backup.subarray(0, backup.length - 40)],
      ['E_BACKUP_INVALID', gzipSync(lines.slice(0, -1).join('\n'))],
      ['E_BACKUP_INVALID', gzipSync(lines.filter((l) => !l.startsWith('["customers"')).join('\n'))],
      ['E_BACKUP_INVALID', edit((h) => h.tables.customers.push('x"; DROP TABLE users; --'))],
      // Relación rota: usuario de una empresa que no existe
      ['E_BACKUP_INVALID', gzipSync(text.replace('"company_id": ', '"company_id": 9'))],
      ['E_BACKUP_NEWER', edit((h) => h.migrations.push('database/migrations/9999_future'))],
      ['E_BACKUP_NO_SUPERADMIN', gzipSync(text.replace('"superadmin"', '"company_admin"'))],
    ]
    for (const [code, bytes] of cases) {
      const res = await restore(client, token, bytes)
      res.assertStatus(422)
      assert.equal(res.body().errors[0].code, code)
    }

    const wrong = await restore(client, token, backup, 'not-my-password')
    wrong.assertStatus(422)
    assert.equal(wrong.body().errors[0].rule, 'currentPassword')

    assert.equal((await Company.firstOrFail()).name, 'Current')
    assert.isFalse(await stagingExists())
    ;(await client.get('/auth/me').bearerToken(token)).assertStatus(200)
  })

  test('si no se puede guardar la copia previa, no se restaura', async ({ client, assert }) => {
    await seed()
    const token = await login(client)
    const backup = await download(client, token)
    await db.from('companies').update({ name: 'Current' })
    const disk = drive.use()
    const put = disk.put
    disk.put = async () => {
      throw new Error('bucket down')
    }
    try {
      ;(await restore(client, token, backup)).assertStatus(503)
    } finally {
      disk.put = put
    }
    assert.equal((await Company.firstOrFail()).name, 'Current')
    assert.isFalse(await stagingExists())
  })

  test('no se pueden descargar otros archivos con la ruta de copias', async ({ client }) => {
    await seed()
    const token = await login(client)
    ;(
      await client.get('/admin/database/safety-copies/..%2F..%2Fsecret.gz').bearerToken(token)
    ).assertStatus(404)
  })
})
