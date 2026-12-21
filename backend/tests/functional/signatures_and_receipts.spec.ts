import { test } from '@japa/runner'
import { ApiRequest } from '@japa/api-client'
import sharp from 'sharp'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import Contract from '#models/contract'
import DocumentPhoto from '#models/document_photo'
import Receipt from '#models/receipt'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret12345!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret12345!' }

function binaryParser(res: any, cb: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = []
  res.on('data', (c: Buffer) => chunks.push(Buffer.from(c)))
  res.on('end', () => cb(null, Buffer.concat(chunks)))
}

/** Firma de prueba: trazo negro sobre fondo transparente, como la que sale del canvas */
async function signature(blank = false) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200">${
    blank ? '' : '<path d="M20 150 C 120 20, 220 180, 320 60 S 520 160, 580 40" stroke="#000" stroke-width="6" fill="none"/>'
  }</svg>`
  const png = await sharp(Buffer.from(svg)).png().toBuffer()
  return `data:image/png;base64,${png.toString('base64')}`
}
const jpeg = (color: string) =>
  sharp({ create: { width: 60, height: 40, channels: 3, background: color } }).jpeg().toBuffer()

async function seed() {
  const a = await Company.create({ name: 'Acme', legalName: 'Acme Painting LLC', slug: 'acme', primaryColor: '#1F5C99', defaultLocale: 'en' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  const userA = await User.create({ ...ADMIN_A, fullName: 'Bob Builder', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  const customer = await Customer.create({ companyId: a.id, name: 'Jane Owner', address: '9 Elm St', cityStateZip: 'Warwick, RI 02888' })
  const job = await Job.create({ companyId: a.id, customerId: customer.id, name: 'House', address: '9 Elm St' })
  const contract = await Contract.create({
    companyId: a.id,
    kind: 'contract',
    customerId: customer.id,
    jobId: job.id,
    tempNumber: 1,
    contractDate: (await import('luxon')).DateTime.fromISO('2026-12-20'),
    clientName: 'Jane Owner',
    clientAddress: '9 Elm St, Warwick, RI 02888',
    contractorName: 'Acme Painting LLC',
    totalPrice: 1000,
    status: 'draft',
    locale: 'en',
  })
  return { a, b, userA, customer, job, contract }
}
const login = async (client: any, creds = ADMIN_A) => (await client.post('/auth/login').json(creds)).body().data.token as string

test.group('Firmas en pantalla, fotos Antes/Después y recibos', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.setup(() => {
    ApiRequest.addParser('application/pdf', binaryParser)
    return () => ApiRequest.removeParser('application/pdf')
  })

  test('Mi cuenta guarda, devuelve y borra la firma del contratista', async ({ client, assert }) => {
    await seed()
    const token = await login(client)
    let me = await client.get('/auth/me').bearerToken(token)
    assert.isFalse(JSON.stringify(me.body()).includes('"hasSignature":true'))

    const saved = await client.put('/account/signature').bearerToken(token).json({ image: await signature() })
    saved.assertStatus(200)
    assert.match(saved.body().data.image, /^data:image\/png;base64,/)
    // Se recorta al trazo: queda más pequeña que el lienzo original
    const meta = await sharp(Buffer.from(saved.body().data.image.split(',')[1], 'base64')).metadata()
    assert.isBelow(meta.width!, 600)

    me = await client.get('/auth/me').bearerToken(token)
    assert.include(JSON.stringify(me.body()), '"hasSignature":true')
    assert.notInclude(JSON.stringify(me.body()), 'base64')

    const shown = await client.get('/account/signature').bearerToken(token)
    assert.equal(shown.body().data.image, saved.body().data.image)

    ;(await client.delete('/account/signature').bearerToken(token)).assertStatus(200)
    assert.isNull((await client.get('/account/signature').bearerToken(token)).body().data.image)
  })

  test('rechaza firmas vacías o que no son PNG', async ({ client }) => {
    await seed()
    const token = await login(client)
    ;(await client.put('/account/signature').bearerToken(token).json({ image: await signature(true) })).assertStatus(422)
    ;(await client.put('/account/signature').bearerToken(token).json({ image: 'data:image/png;base64,AAAA' })).assertStatus(422)
    ;(await client.put('/account/signature').bearerToken(token).json({ image: 'hola' })).assertStatus(422)
  })

  test('contrato: firma del cliente y del contratista (guardada) → queda firmado con número', async ({ client, assert }) => {
    const { contract } = await seed()
    const token = await login(client)

    // Sin firma guardada, el contratista no puede firmar
    const noSaved = await client.post(`/contracts/${contract.id}/signatures`).bearerToken(token).json({ role: 'contractor' })
    noSaved.assertStatus(409)
    noSaved.assertBodyContains({ errors: [{ code: 'E_NO_SAVED_SIGNATURE' }] })

    const byClient = await client
      .post(`/contracts/${contract.id}/signatures`)
      .bearerToken(token)
      .json({ role: 'client', image: await signature() })
    byClient.assertStatus(200)
    let c = byClient.body().data
    assert.equal(c.status, 'draft')
    assert.equal(c.signatures.client.name, 'Jane Owner')
    assert.match(c.signatures.client.image, /^data:image\/png/)
    assert.isNull(c.signatures.contractor)

    // Se puede quitar mientras no esté firmado
    c = (await client.delete(`/contracts/${contract.id}/signatures/client`).bearerToken(token)).body().data
    assert.isNull(c.signatures.client)
    await client.post(`/contracts/${contract.id}/signatures`).bearerToken(token).json({ role: 'client', image: await signature(), name: 'Jane O.' })

    await client.put('/account/signature').bearerToken(token).json({ image: await signature() })
    const byContractor = await client.post(`/contracts/${contract.id}/signatures`).bearerToken(token).json({ role: 'contractor' })
    byContractor.assertStatus(200)
    c = byContractor.body().data
    assert.equal(c.status, 'signed')
    assert.equal(c.label, 'C-0001')
    assert.isTrue(c.clausesLocked)
    assert.isNotNull(c.signedAt)
    assert.equal(c.signatures.client.name, 'Jane O.')
    assert.equal(c.signatures.contractor.name, 'Bob Builder')

    // En la lista no viajan las imágenes de las firmas
    const list = (await client.get('/contracts').bearerToken(token)).body().data
    assert.isUndefined(list[0].signatures.client.image)
    assert.equal(list[0].signatures.client.name, 'Jane O.')

    // Firmado: ya no se cambian las firmas, pero sí se agregan fotos (el "Después")
    ;(await client.delete(`/contracts/${contract.id}/signatures/client`).bearerToken(token)).assertStatus(409)
    const after = await client
      .post(`/contracts/${contract.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#336699'), { filename: 'after.jpg' })
      .field('stage', 'after')
    after.assertStatus(201)

    const pdf = await client.get(`/contracts/${contract.id}/pdf`).bearerToken(token)
    pdf.assertStatus(200)
    const body = pdf.body() as Buffer
    assert.equal(body.subarray(0, 4).toString(), '%PDF')
    // Dos firmas + una foto como imágenes en el PDF
    assert.isAtLeast(body.toString('latin1').split('/Subtype /Image').length - 1, 3)
  })

  test('contrato: fotos Antes/Después con URL firmada; otra empresa no las ve', async ({ client, assert }) => {
    const { contract } = await seed()
    const token = await login(client)
    const tokenB = await login(client, ADMIN_B)
    const before = await client
      .post(`/contracts/${contract.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#aa0000'), { filename: 'b.jpg' })
      .field('stage', 'before')
    before.assertStatus(201)
    const before2 = await client
      .post(`/contracts/${contract.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#00aa00'), { filename: 'b2.jpg' })
      .field('stage', 'before')
    assert.equal(before2.body().data.position, 2)

    const bad = await client
      .post(`/contracts/${contract.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#000'), { filename: 'x.jpg' })
      .field('stage', 'during')
    bad.assertStatus(422)

    const detail = (await client.get(`/contracts/${contract.id}`).bearerToken(token)).body().data
    assert.deepEqual(detail.photos.map((p: any) => p.stage), ['before', 'before'])

    // La URL firmada sirve la foto sin token; sin firma, no
    const url = new URL(detail.photos[0].url)
    const file = await client.get(url.pathname + url.search)
    file.assertStatus(200)
    ;(await client.get(url.pathname)).assertStatus(403)

    // Otra empresa no puede subir ni borrar
    ;(await client.delete(`/contracts/${contract.id}/photos/${detail.photos[0].id}`).bearerToken(tokenB)).assertStatus(404)

    const photo = await DocumentPhoto.findOrFail(detail.photos[0].id)
    ;(await client.delete(`/contracts/${contract.id}/photos/${photo.id}`).bearerToken(token)).assertStatus(200)
    assert.isFalse(await drive.use().exists(photo.path))

    // Borrar el borrador borra también los archivos de sus fotos
    const other = await DocumentPhoto.findOrFail(before2.body().data.id)
    ;(await client.delete(`/contracts/${contract.id}`).bearerToken(token)).assertStatus(200)
    assert.isFalse(await drive.use().exists(other.path))
  })

  test('recibo: se crea con lo mínimo, se firma, queda bloqueado y se anula', async ({ client, assert }) => {
    const { contract, customer, job } = await seed()
    const token = await login(client)
    const tokenB = await login(client, ADMIN_B)

    ;(await client.post('/receipts').bearerToken(token).json({})).assertStatus(422)
    const created = await client.post('/receipts').bearerToken(token).json({ contractId: contract.id, amount: 350, description: 'Deposit', paymentMethod: 'zelle' })
    created.assertStatus(201)
    const r = created.body().data
    assert.equal(r.label, 'R-0001')
    assert.equal(r.status, 'draft')
    assert.equal(r.amount, 350)
    assert.equal(r.clientName, 'Jane Owner')
    assert.equal(r.customerId, customer.id)
    assert.equal(r.jobId, job.id)
    assert.isNotNull(r.receiptDate)

    const second = await client.post('/receipts').bearerToken(token).json({ amount: 10, clientName: 'Walk-in' })
    assert.equal(second.body().data.label, 'R-0002')
    // Numeración por empresa
    assert.equal((await client.post('/receipts').bearerToken(tokenB).json({ amount: 5 })).body().data.label, 'R-0001')
    ;(await client.get(`/receipts/${r.id}`).bearerToken(tokenB)).assertStatus(404)

    const edited = await client.put(`/receipts/${r.id}`).bearerToken(token).json({ amount: 400, paymentReference: 'ZL-77' })
    assert.equal(edited.body().data.amount, 400)

    await client
      .post(`/receipts/${r.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#888'), { filename: 'b.jpg' })
      .field('stage', 'before')

    // Sin firmas no se anula (se borra); con una sola firma sigue editable
    ;(await client.post(`/receipts/${r.id}/void`).bearerToken(token).json({ reason: 'error' })).assertStatus(409)
    await client.post(`/receipts/${r.id}/signatures`).bearerToken(token).json({ role: 'client', image: await signature() })
    await client.put('/account/signature').bearerToken(token).json({ image: await signature() })
    const signed = (await client.post(`/receipts/${r.id}/signatures`).bearerToken(token).json({ role: 'contractor' })).body().data
    assert.equal(signed.status, 'signed')
    assert.equal(signed.photos.length, 1)

    // Firmado se puede editar, pero queda el historial y la marca "editado después de firmar"
    assert.isNull(signed.editedAfterSigningAt)
    const afterSign = await client
      .put(`/receipts/${r.id}`)
      .bearerToken(token)
      .json({ amount: 450, details: 'Two coats on the porch' })
    afterSign.assertStatus(200)
    const e = afterSign.body().data
    assert.equal(e.status, 'signed')
    assert.equal(e.amount, 450)
    assert.equal(e.details, 'Two coats on the porch')
    assert.isNotNull(e.editedAfterSigningAt)
    assert.lengthOf(e.edits, 1)
    assert.equal(e.edits[0].userName, 'Bob Builder')
    assert.deepEqual(e.edits[0].changes.amount, { from: '400.00', to: '450.00' })
    assert.deepEqual(e.edits[0].changes.details, { from: null, to: 'Two coats on the porch' })
    // Guardar sin cambios no agrega historial; las firmas siguen bloqueadas
    const same = await client.put(`/receipts/${r.id}`).bearerToken(token).json({ amount: 450 })
    assert.lengthOf(same.body().data.edits, 1)
    ;(await client.delete(`/receipts/${r.id}/signatures/client`).bearerToken(token)).assertStatus(409)
    ;(await client.delete(`/receipts/${r.id}`).bearerToken(token)).assertStatus(409)

    const pdf = await client.get(`/receipts/${r.id}/pdf`).bearerToken(token)
    pdf.assertStatus(200)
    assert.equal((pdf.body() as Buffer).subarray(0, 4).toString(), '%PDF')

    const voided = await client.post(`/receipts/${r.id}/void`).bearerToken(token).json({ reason: 'Wrong amount' })
    voided.assertStatus(200)
    assert.equal(voided.body().data.status, 'void')
    // Anulado ya no se edita
    ;(await client.put(`/receipts/${r.id}`).bearerToken(token).json({ amount: 5 })).assertStatus(409)

    // Un borrador sí se borra, con sus fotos
    const draftId = second.body().data.id
    ;(await client.delete(`/receipts/${draftId}`).bearerToken(token)).assertStatus(200)
    assert.isNull(await Receipt.find(draftId))

    const list = (await client.get('/receipts').bearerToken(token)).body().data
    assert.deepEqual(list.map((x: any) => x.label), ['R-0001'])
  })

  test('recibo: "Recibimos de", dirección y obra escritos se guardan como cliente y obra', async ({ client, assert }) => {
    const { customer, job } = await seed()
    const token = await login(client)

    // Cliente y obra nuevos: se crean (con Customer ID)
    const created = await client.post('/receipts').bearerToken(token).json({
      amount: 120,
      clientName: 'Mike Neighbor',
      clientAddress: '5 Oak St, Cranston RI',
      jobName: 'Fence',
    })
    created.assertStatus(201)
    const r = created.body().data
    const newCustomer = await Customer.findOrFail(r.customerId)
    assert.equal(newCustomer.name, 'Mike Neighbor')
    assert.equal(newCustomer.address, '5 Oak St, Cranston RI')
    assert.isNotNull(newCustomer.externalCode)
    assert.equal(r.job.name, 'Fence')
    assert.equal((await Job.findOrFail(r.jobId)).customerId, newCustomer.id)

    // Existentes (sin distinguir mayúsculas): se reutilizan, no se duplican
    const again = await client
      .post('/receipts')
      .bearerToken(token)
      .json({ amount: 50, clientName: 'jane owner', jobName: 'HOUSE' })
    assert.equal(again.body().data.customerId, customer.id)
    assert.equal(again.body().data.jobId, job.id)
    assert.equal((await Customer.query().where('company_id', customer.companyId)).length, 2)

    // Solo el nombre: cliente sin obra
    const onlyName = await client.post('/receipts').bearerToken(token).json({ amount: 10, clientName: 'Walk-in Joe' })
    assert.isNotNull(onlyName.body().data.customerId)
    assert.isNull(onlyName.body().data.jobId)

    // Al editar se puede cambiar la obra o quitarla
    const edited = await client
      .put(`/receipts/${r.id}`)
      .bearerToken(token)
      .json({ clientName: 'Mike Neighbor', clientAddress: '5 Oak St, Cranston RI', jobName: 'Deck' })
    assert.equal(edited.body().data.job.name, 'Deck')
    const cleared = await client
      .put(`/receipts/${r.id}`)
      .bearerToken(token)
      .json({ clientName: 'Mike Neighbor', jobName: null })
    assert.isNull(cleared.body().data.jobId)
    assert.equal(cleared.body().data.customerId, newCustomer.id)
  })

  test('descripción por foto: al subir, editar (aun firmado) y en el PDF', async ({ client, assert }) => {
    const { contract } = await seed()
    const token = await login(client)
    const tokenB = await login(client, ADMIN_B)

    const up = await client
      .post(`/contracts/${contract.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#446688'), { filename: 'b.jpg' })
      .field('stage', 'before')
      .field('caption', 'Peeling paint on the porch')
    up.assertStatus(201)
    assert.equal(up.body().data.caption, 'Peeling paint on the porch')
    const id = up.body().data.id

    const changed = await client
      .patch(`/contracts/${contract.id}/photos/${id}`)
      .bearerToken(token)
      .json({ caption: 'Porch before scraping' })
    changed.assertStatus(200)
    assert.equal(changed.body().data.caption, 'Porch before scraping')
    ;(
      await client.patch(`/contracts/${contract.id}/photos/${id}`).bearerToken(tokenB).json({ caption: 'x' })
    ).assertStatus(404)
    ;(
      await client
        .patch(`/contracts/${contract.id}/photos/${id}`)
        .bearerToken(token)
        .json({ caption: 'x'.repeat(501) })
    ).assertStatus(422)

    const detail = (await client.get(`/contracts/${contract.id}`).bearerToken(token)).body().data
    assert.equal(detail.photos[0].caption, 'Porch before scraping')

    // Receipt firmado: la descripción de la foto se puede cambiar
    const r = (await client.post('/receipts').bearerToken(token).json({ amount: 20, clientName: 'Jane Owner' })).body()
      .data
    const rp = await client
      .post(`/receipts/${r.id}/photos`)
      .bearerToken(token)
      .file('photo', await jpeg('#884466'), { filename: 'a.jpg' })
      .field('stage', 'after')
    assert.isNull(rp.body().data.caption)
    await client.post(`/receipts/${r.id}/signatures`).bearerToken(token).json({ role: 'client', image: await signature() })
    await client.put('/account/signature').bearerToken(token).json({ image: await signature() })
    await client.post(`/receipts/${r.id}/signatures`).bearerToken(token).json({ role: 'contractor' })
    const rc = await client
      .patch(`/receipts/${r.id}/photos/${rp.body().data.id}`)
      .bearerToken(token)
      .json({ caption: 'Finished wall' })
    rc.assertStatus(200)
    const pdf = await client.get(`/receipts/${r.id}/pdf`).bearerToken(token)
    pdf.assertStatus(200)
  })
})
