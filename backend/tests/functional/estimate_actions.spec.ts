import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from '@japa/runner'
import { ApiRequest } from '@japa/api-client'
import { DateTime } from 'luxon'
import JSZip from 'jszip'
import ExcelJS from 'exceljs'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import Company from '#models/company'
import User from '#models/user'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import { importEstimatesFolder } from '#services/estimate_importer'
import { parseEstimateWorkbook } from '#services/estimate_excel_parser'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const INVOICE_DIR = app.makePath('..', '..', 'invoice')

/** superagent no guarda en memoria los tipos binarios que no conoce */
function binaryParser(res: any, cb: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = []
  res.on('data', (c: Buffer) => chunks.push(Buffer.from(c)))
  res.on('end', () => cb(null, Buffer.concat(chunks)))
}
const bytes = (res: any) => res.body() as Buffer

async function seed() {
  const a = await Company.create({
    name: 'Acme',
    legalName: 'Acme Painting LLC',
    slug: 'acme',
    primaryColor: '#1F5C99',
    phone: '401-000-0000',
    email: 'office@acme.test',
    address: '1 Main St\nProvidence RI 02903',
  })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  const bCustomer = await Customer.create({ companyId: b.id, name: 'Blue Customer' })
  const bJob = await Job.create({ companyId: b.id, customerId: bCustomer.id, name: 'Blue Job' })
  const bEstimate = await Estimate.create({
    companyId: b.id,
    customerId: bCustomer.id,
    jobId: bJob.id,
    number: 1,
    issueDate: DateTime.fromISO('2026-11-01'),
    status: 'approved',
    total: 100,
    subtotal: 100,
  })
  return { a, b, bEstimate }
}

async function tokenFor(client: any, creds: typeof ADMIN_A) {
  return (await client.post('/auth/login').json(creds)).body().data.token as string
}

async function createEstimate(client: any, token: string, overrides: Record<string, unknown> = {}) {
  const customer = await client.post('/customers').bearerToken(token).json({
    name: 'Stand Corporation',
    externalCode: '1.001',
    address: '105 Pennsylvania Ave',
    cityStateZip: 'Warwick, RI, 02888',
  })
  const job = await client.post('/jobs').bearerToken(token).json({
    customerId: customer.body().data.id,
    name: 'Sweetbriar – Interior',
    address: 'Sweetbriar Apartments',
    workType: 'interior',
  })
  const estimate = await client
    .post('/estimates')
    .bearerToken(token)
    .json({
      jobId: job.body().data.id,
      number: 31,
      issueDate: '2026-10-26',
      termsText: 'Terms: Payment due upon receipt',
      reminderText: 'Reminder: Thank you',
      lines: [
        { lineDate: '2026-10-26', unitLabel: 'APT#13', description: 'Painting', amount: 3250 },
        { description: 'Additional Work:', isSectionHeader: true },
        { unitLabel: 'APT#8', description: 'Repair', men: 1, hours: 5, amount: 150.5 },
      ],
      ...overrides,
    })
  return { job: job.body().data, estimate: estimate.body().data }
}

const status = (client: any, token: string, id: number, body: Record<string, unknown>) =>
  client.post(`/estimates/${id}/status`).bearerToken(token).json(body)

test.group('Presupuestos: editar, eliminar, anular, copiar y exportar', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.setup(() => {
    for (const type of [XLSX, 'application/zip', 'application/pdf'])
      ApiRequest.addParser(type, binaryParser)
    return () => {
      for (const type of [XLSX, 'application/zip', 'application/pdf']) ApiRequest.removeParser(type)
    }
  })

  test('solo se editan borradores y enviados; el borrado físico es solo para borradores', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token)

    ;(
      await client.put(`/estimates/${estimate.id}`).bearerToken(token).json({ notes: 'borrador' })
    ).assertStatus(200)
    ;(await status(client, token, estimate.id, { status: 'sent' })).assertStatus(200)
    ;(
      await client.put(`/estimates/${estimate.id}`).bearerToken(token).json({ notes: 'enviado' })
    ).assertStatus(200)

    // enviado: no se borra
    const delSent = await client.delete(`/estimates/${estimate.id}`).bearerToken(token)
    delSent.assertStatus(409)
    assert.equal(delSent.body().errors[0].code, 'E_ESTIMATE_NOT_DRAFT')

    for (const s of ['approved', 'rejected']) {
      ;(await status(client, token, estimate.id, { status: s })).assertStatus(200)
      const locked = await client
        .put(`/estimates/${estimate.id}`)
        .bearerToken(token)
        .json({ notes: 'x' })
      locked.assertStatus(409)
      assert.equal(locked.body().errors[0].code, 'E_ESTIMATE_LOCKED')
      ;(await client.delete(`/estimates/${estimate.id}`).bearerToken(token)).assertStatus(409)
    }

    // borrador: se borra
    ;(await status(client, token, estimate.id, { status: 'draft' })).assertStatus(200)
    ;(await client.delete(`/estimates/${estimate.id}`).bearerToken(token)).assertStatus(200)
    assert.isNull(await Estimate.find(estimate.id))
  })

  test('anular exige motivo, conserva el número y no aplica a facturados ni borradores', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token, { status: 'approved' })

    const noReason = await client
      .post(`/estimates/${estimate.id}/void`)
      .bearerToken(token)
      .json({ reason: ' ' })
    noReason.assertStatus(422)
    assert.equal(noReason.body().errors[0].field, 'reason')

    // facturado: ni anular ni borrar mientras el invoice esté activo
    const invoice = (
      await client.post(`/estimates/${estimate.id}/invoice`).bearerToken(token)
    ).body().data
    const voidInvoiced = await client
      .post(`/estimates/${estimate.id}/void`)
      .bearerToken(token)
      .json({ reason: 'Cliente canceló' })
    voidInvoiced.assertStatus(409)
    assert.equal(voidInvoiced.body().errors[0].code, 'E_ESTIMATE_INVOICED')
    ;(await client.delete(`/estimates/${estimate.id}`).bearerToken(token)).assertStatus(409)

    // al anular el invoice vuelve a 'approved' y ya se puede anular
    ;(
      await client
        .post(`/invoices/${invoice.id}/status`)
        .bearerToken(token)
        .json({ status: 'void' })
    ).assertStatus(200)
    const voided = await client
      .post(`/estimates/${estimate.id}/void`)
      .bearerToken(token)
      .json({ reason: 'Cliente canceló' })
    voided.assertStatus(200)
    const data = voided.body().data
    assert.equal(data.status, 'void')
    assert.equal(data.number, 31)
    assert.equal(data.voidReason, 'Cliente canceló')
    assert.isNotNull(data.voidedAt)

    const again = await client
      .post(`/estimates/${estimate.id}/void`)
      .bearerToken(token)
      .json({ reason: 'otra vez' })
    assert.equal(again.body().errors[0].code, 'E_ALREADY_VOID')
    ;(await status(client, token, estimate.id, { status: 'draft' })).assertStatus(409)
    ;(
      await client.put(`/estimates/${estimate.id}`).bearerToken(token).json({ notes: 'x' })
    ).assertStatus(409)

    // un borrador no se anula: se elimina
    const { estimate: draft } = await createEstimate(client, token, { number: 40 })
    const voidDraft = await client
      .post(`/estimates/${draft.id}/void`)
      .bearerToken(token)
      .json({ reason: 'no aplica' })
    assert.equal(voidDraft.body().errors[0].code, 'E_VOID_DRAFT')
  })

  test('Facturado manual: aprobado → facturado → aprobado, y se puede anular', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token, { number: 50 })

    // desde borrador no se marca facturado
    ;(await status(client, token, estimate.id, { status: 'invoiced' })).assertStatus(409)
    ;(await status(client, token, estimate.id, { status: 'approved' })).assertStatus(200)
    const invoiced = await status(client, token, estimate.id, { status: 'invoiced' })
    invoiced.assertStatus(200)
    assert.equal(invoiced.body().data.status, 'invoiced')
    // facturado queda en solo lectura
    ;(
      await client.put(`/estimates/${estimate.id}`).bearerToken(token).json({ notes: 'x' })
    ).assertStatus(409)

    const back = await status(client, token, estimate.id, { status: 'approved' })
    back.assertStatus(200)
    assert.equal(back.body().data.status, 'approved')

    ;(await status(client, token, estimate.id, { status: 'invoiced' })).assertStatus(200)
    const voided = await client
      .post(`/estimates/${estimate.id}/void`)
      .bearerToken(token)
      .json({ reason: 'Error' })
    voided.assertStatus(200)
    assert.equal(voided.body().data.status, 'void')
  })

  test('copiar: borrador con numeración temporal y número definitivo al enviar', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate, job } = await createEstimate(client, token, { status: 'approved' })

    const copy = await client.post(`/estimates/${estimate.id}/copy`).bearerToken(token)
    copy.assertStatus(201)
    const c1 = copy.body().data
    assert.equal(c1.status, 'draft')
    assert.isNull(c1.number)
    assert.equal(c1.tempNumber, 1)
    assert.equal(c1.label, 'BORR-0001')
    assert.equal(c1.copiedFromId, estimate.id)
    assert.equal(c1.jobId, job.id)
    assert.equal(c1.issueDate, DateTime.now().toISODate())
    assert.equal(c1.total, estimate.total)
    assert.equal(c1.termsText, estimate.termsText)
    assert.deepEqual(
      c1.lines.map((l: any) => [l.unitLabel, l.description, l.amount, l.isSectionHeader]),
      estimate.lines.map((l: any) => [l.unitLabel, l.description, l.amount, l.isSectionHeader])
    )

    const c2 = (await client.post(`/estimates/${estimate.id}/copy`).bearerToken(token)).body().data
    assert.equal(c2.label, 'BORR-0002')
    // la lista muestra las dos copias sin número
    const list = (await client.get('/estimates').bearerToken(token)).body().data
    assert.sameMembers(
      list.filter((e: any) => e.number === null).map((e: any) => e.label),
      ['BORR-0001', 'BORR-0002']
    )

    // número repetido → 422; sin número → max+1 de la obra; con número libre → ese número
    const dup = await status(client, token, c1.id, { status: 'sent', number: 31 })
    dup.assertStatus(422)
    assert.equal(dup.body().errors[0].field, 'number')
    const sent = await status(client, token, c1.id, { status: 'sent' })
    sent.assertStatus(200)
    assert.equal(sent.body().data.number, 32)
    assert.equal(sent.body().data.label, '32')
    const approved = await status(client, token, c2.id, { status: 'approved', number: 45 })
    assert.equal(approved.body().data.number, 45)

    // otra empresa no puede copiar ni anular
    const tokenB = await tokenFor(client, ADMIN_B)
    ;(await client.post(`/estimates/${estimate.id}/copy`).bearerToken(tokenB)).assertStatus(404)
    ;(
      await client
        .post(`/estimates/${estimate.id}/void`)
        .bearerToken(tokenB)
        .json({ reason: 'hack' })
    ).assertStatus(404)
  })

  test('líneas duplicadas: se guardan en orden con posiciones seguidas y el total se recalcula', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token)
    const fields = [
      'lineDate',
      'unitLabel',
      'description',
      'men',
      'hours',
      'amount',
      'costCode',
      'isSectionHeader',
    ] as const
    const pick = (l: any) => Object.fromEntries(fields.map((f) => [f, l[f] ?? null]))

    const before = (await client.get(`/estimates/${estimate.id}`).bearerToken(token)).body().data
    const lines = before.lines.map(pick)
    // "Duplicar" en la línea 1 (copia justo debajo) y luego "Duplicar seleccionadas" con el subtítulo y la última línea (copias al final)
    const edited = [lines[0], { ...lines[0] }, lines[1], lines[2], { ...lines[1] }, { ...lines[2] }]
    const res = await client
      .put(`/estimates/${estimate.id}`)
      .bearerToken(token)
      .json({ lines: edited })
    res.assertStatus(200)

    const after = (await client.get(`/estimates/${estimate.id}`).bearerToken(token)).body().data
    assert.equal(Number(after.total), 3250 * 2 + 150.5 * 2)
    assert.lengthOf(after.lines, 6)
    assert.deepEqual(after.lines.map(pick), edited)
    const positions = after.lines.map((l: any) => l.position)
    assert.deepEqual(positions, [1, 2, 3, 4, 5, 6])
    assert.lengthOf(new Set(after.lines.map((l: any) => l.id)), 6)
  })

  test('descargas: PDF para ver o adjunto, Excel adjunto, nombre MM-DD-YYYY-Presp-N', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token)

    const view = await client.get(`/estimates/${estimate.id}/pdf`).bearerToken(token)
    view.assertStatus(200)
    assert.match(
      view.header('content-disposition')!,
      /^inline; filename="10-26-2026-Presp-31\.pdf"/
    )

    const pdf = await client
      .get(`/estimates/${estimate.id}/pdf`)
      .qs({ download: 1 })
      .bearerToken(token)
    pdf.assertHeader('content-type', 'application/pdf')
    assert.match(
      pdf.header('content-disposition')!,
      /^attachment; filename="10-26-2026-Presp-31\.pdf"/
    )
    assert.equal(bytes(pdf).subarray(0, 5).toString(), '%PDF-')

    const xlsx = await client.get(`/estimates/${estimate.id}/xlsx`).bearerToken(token)
    xlsx.assertStatus(200)
    xlsx.assertHeader('content-type', XLSX)
    assert.match(
      xlsx.header('content-disposition')!,
      /^attachment; filename="10-26-2026-Presp-31\.xlsx"/
    )

    // Datos de la empresa desde la ficha y ningún dato de la plantilla de BBB
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(bytes(xlsx) as any)
    const ws = wb.getWorksheet('Billing Statement')!
    assert.equal(ws.getCell('A1').value, 'ACME PAINTING LLC')
    assert.equal(ws.getCell('A2').value, '1 Main St')
    assert.equal(ws.getCell('F2').value, '401-000-0000')
    assert.equal(ws.getCell('F9').value, 'Stand Corporation')
    const raw = await JSZip.loadAsync(bytes(xlsx))
    const all = (
      await Promise.all(Object.values(raw.files).map((f) => (f.dir ? '' : f.async('string'))))
    ).join('')
    for (const leak of ['calin_14may', 'Danny', 'BBB QUALITY', 'Huauya', 'Puchuri'])
      assert.notInclude(all, leak)

    // copia con número temporal
    const copy = (await client.post(`/estimates/${estimate.id}/copy`).bearerToken(token)).body()
      .data
    const copyXlsx = await client.get(`/estimates/${copy.id}/xlsx`).bearerToken(token)
    assert.include(copyXlsx.header('content-disposition'), `-Presp-BORR-0001.xlsx`)

    // aislamiento
    const tokenB = await tokenFor(client, ADMIN_B)
    ;(await client.get(`/estimates/${estimate.id}/xlsx`).bearerToken(tokenB)).assertStatus(404)
  })

  test('ida y vuelta: el presupuesto 36 exportado a Excel se vuelve a leer con el mismo total', async ({
    client,
    assert,
  }) => {
    if (!existsSync(path.join(INVOICE_DIR, 'cliente1'))) {
      assert.plan(0)
      return // carpeta de Excel no disponible en este equipo
    }
    const { a } = await seed()
    await importEstimatesFolder({ folder: path.join(INVOICE_DIR, 'cliente1'), companySlug: a.slug })
    const e36 = await Estimate.query().where('company_id', a.id).where('number', 36).firstOrFail()
    const token = await tokenFor(client, ADMIN_A)

    const res = await client.get(`/estimates/${e36.id}/xlsx`).bearerToken(token)
    res.assertStatus(200)
    const dir = await mkdtemp(path.join(tmpdir(), 'presp-'))
    try {
      const file = path.join(dir, '12-07-2026-Presp-1.xlsx')
      await writeFile(file, bytes(res))
      const parsed = await parseEstimateWorkbook(file)
      const original = await parseEstimateWorkbook(
        path.join(INVOICE_DIR, 'cliente1', '12-07-2026-Presp-1.xlsx')
      )
      assert.equal(parsed.number, 36)
      assert.equal(parsed.amountDue, 6125)
      assert.equal(parsed.computedTotal, 6125)
      assert.equal(parsed.issueDate.toISODate(), original.issueDate.toISODate())
      assert.equal(parsed.customerCode, original.customerCode)
      assert.deepEqual(parsed.billTo, original.billTo)
      assert.deepEqual(
        parsed.lines.map((l) => [l.unitLabel, l.description, l.amount]),
        original.lines.map((l) => [l.unitLabel, l.description, l.amount])
      )

      const report = await importEstimatesFolder({ folder: dir, companySlug: a.slug, dryRun: true })
      assert.equal(report.total, 6125)
      assert.equal(report.rows[0].action, 'skip') // ya existe: dry-run no duplica

      // Se conserva la tabla Table1 con sus 7 columnas y la hoja con su formato
      const zip = await JSZip.loadAsync(bytes(res))
      const table = await zip.file('xl/tables/table1.xml')!.async('string')
      assert.include(table, 'ref="A15:G27"')
      assert.include(table, '<tableColumns count="7">')
      const sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
      assert.include(sheet, '<mergeCell ref="F4:G4"/>')
      assert.include(sheet, '<f>SUBTOTAL(109,Table1[Balance])</f><v>6125</v>')
      assert.include(sheet, 'width="49.109375"')
      assert.isNull(zip.file('xl/calcChain.xml'))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test('Excel con más líneas que la plantilla: amplía la tabla y mueve los totales', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = await tokenFor(client, ADMIN_A)
    const lines = Array.from({ length: 15 }, (_, i) => ({
      unitLabel: `APT#${i + 1}`,
      description: 'Paint',
      amount: 100,
    }))
    const { estimate } = await createEstimate(client, token, { lines })
    const res = await client.get(`/estimates/${estimate.id}/xlsx`).bearerToken(token)
    const dir = await mkdtemp(path.join(tmpdir(), 'presp-'))
    try {
      const file = path.join(dir, 'x.xlsx')
      await writeFile(file, bytes(res))
      const parsed = await parseEstimateWorkbook(file)
      assert.lengthOf(parsed.lines, 15)
      assert.equal(parsed.amountDue, 1500)
      assert.equal(parsed.computedTotal, 1500)
      const table = await (
        await JSZip.loadAsync(await readFile(file))
      )
        .file('xl/tables/table1.xml')!
        .async('string')
      assert.include(table, 'ref="A15:G47"') // cabecera 15 + 15 líneas + 14 separadores + 2 filas finales + totales
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test('descarga en lote (.zip) y aislamiento entre empresas', async ({ client, assert }) => {
    const { bEstimate } = await seed()
    const token = await tokenFor(client, ADMIN_A)
    const { estimate } = await createEstimate(client, token)
    const copy = (await client.post(`/estimates/${estimate.id}/copy`).bearerToken(token)).body()
      .data

    for (const format of ['pdf', 'xlsx'] as const) {
      const res = await client
        .post('/estimates/export')
        .bearerToken(token)
        .json({ ids: [estimate.id, copy.id], format })
      res.assertStatus(200)
      res.assertHeader('content-type', 'application/zip')
      assert.match(
        res.header('content-disposition')!,
        /^attachment; filename="Invoices-.*\.zip"/
      )
      const zip = await JSZip.loadAsync(bytes(res))
      const names = Object.keys(zip.files).sort()
      assert.lengthOf(names, 2)
      assert.include(names, `10-26-2026-Presp-31.${format}`)
    }

    const foreign = await client
      .post('/estimates/export')
      .bearerToken(token)
      .json({ ids: [estimate.id, bEstimate.id], format: 'pdf' })
    foreign.assertStatus(404)
    ;(
      await client.post('/estimates/export').bearerToken(token).json({ ids: [], format: 'pdf' })
    ).assertStatus(422)
  })

  test('plantilla propia: se valida al subirla y se usa al exportar', async ({
    client,
    assert,
    cleanup,
  }) => {
    drive.fake('fs')
    cleanup(() => drive.restore('fs'))
    await seed()
    const token = await tokenFor(client, ADMIN_A)

    const notExcel = await client
      .post('/templates/estimate')
      .bearerToken(token)
      .file('file', Buffer.from('hola'.repeat(40)), { filename: 'x.xlsx' })
    notExcel.assertStatus(422)

    // un .xlsx sin tabla de líneas no sirve
    const plain = new ExcelJS.Workbook()
    plain.addWorksheet('Billing Statement').getCell('A1').value = 'Hola'
    const noTable = await client
      .post('/templates/estimate')
      .bearerToken(token)
      .file('file', Buffer.from(await plain.xlsx.writeBuffer()), { filename: 'x.xlsx' })
    noTable.assertStatus(422)
    assert.equal(noTable.body().errors[0].field, 'file')

    const template = await readFile(app.makePath('resources', 'templates', 'estimate-generic.xlsx'))
    const ok = await client
      .post('/templates/estimate')
      .bearerToken(token)
      .file('file', template, { filename: 'mia.xlsx' })
    ok.assertStatus(200)
    assert.isTrue(ok.body().data.custom)
    const company = await Company.findByOrFail('slug', 'acme')
    assert.match(
      company.estimateTemplatePath!,
      new RegExp(`^companies/${company.id}/templates/estimate-.+\\.xlsx$`)
    )

    const { estimate } = await createEstimate(client, token)
    ;(await client.get(`/estimates/${estimate.id}/xlsx`).bearerToken(token)).assertStatus(200)
    ;(await client.get('/templates/estimate/download').bearerToken(token)).assertStatus(200)
    ;(await client.delete('/templates/estimate').bearerToken(token)).assertStatus(200)
    await company.refresh()
    assert.isNull(company.estimateTemplatePath)
  })
})
