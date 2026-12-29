import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Company from '#models/company'
import Customer from '#models/customer'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import User from '#models/user'
import { companyPage, companyPageUrl, robotsTxt, siteUrl, sitemapXml } from '#services/seo'

const INDEX =
  '<!doctype html><html lang="en" translate="no"><head><title>Proyecto USA-ESP</title></head><body><div id="root"></div></body></html>'
const ADMIN = { email: 'seo@acme.test', password: 'Secret123!' }

async function seed() {
  const a = await Company.create({
    name: 'Acme </title><script>alert(1)</script> & Sons',
    slug: 'acme',
    primaryColor: '#1F5C99',
    industry: 'Painting',
    serviceArea: 'Providence, RI',
    address: '1 Main St, Providence 02911',
    phone: '401-000-0000',
    notificationEmail: 'leads@acme.test',
    aboutEn: 'Costs $& less. </script><script>alert(2)</script>',
    defaultLocale: 'en',
  })
  await Company.create({ name: 'Off', slug: 'off', primaryColor: '#1F5C99', isActive: false })
  await User.create({ ...ADMIN, fullName: 'A', role: 'company_admin', companyId: a.id })
  const customer = await Customer.create({ companyId: a.id, name: 'Secret Customer' })
  const job = await Job.create({ companyId: a.id, customerId: customer.id, name: 'Secret Job' })
  const photo = (isPublic: boolean) =>
    JobPhoto.create({ companyId: a.id, jobId: job.id, path: 'x.jpg', isPublic, position: 1 })
  return { a, shown: await photo(true), hidden: await photo(false) }
}

test.group('Buscadores (SEO)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('la página de la empresa sale con sus datos en el HTML y sin inyección', async ({
    assert,
  }) => {
    const { shown } = await seed()
    const html = (await companyPage(INDEX, 'acme'))!
    assert.include(html, `<link data-seo rel="canonical" href="${siteUrl()}/c/acme" />`)
    assert.include(html, 'Painting in Providence, RI</title>')
    assert.include(html, '<h1')
    assert.include(html, 'Costs $&amp; less.')
    assert.include(html, `/public/photos/${shown.id}`)
    assert.notInclude(html, '<script>alert')
    assert.notInclude(html, 'Proyecto USA-ESP')
    for (const secret of ['Secret Customer', 'Secret Job', 'leads@acme.test'])
      assert.notInclude(html, secret)

    const json = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1])
    assert.equal(json['@type'], 'HousePainter')
    assert.equal(json.address.postalCode, '02911')
    assert.equal(json.areaServed, 'Providence, RI')
  })

  test('empresa inactiva o inexistente: sin página ni sitemap', async ({ assert }) => {
    const { shown, hidden } = await seed()
    assert.isNull(await companyPage(INDEX, 'off'))
    assert.isNull(await companyPage(INDEX, 'nope'))
    const xml = await sitemapXml()
    assert.include(xml, `<loc>${companyPageUrl('acme')}</loc>`)
    assert.include(xml, `/public/photos/${shown.id}</image:loc>`)
    assert.notInclude(xml, `/public/photos/${hidden.id}<`)
    assert.notInclude(xml, '/c/off')
    assert.include(robotsTxt(), `Sitemap: ${siteUrl()}/sitemap.xml`)
  })

  test('el admin edita zona y presentación, y la API pública las devuelve', async ({
    client,
    assert,
  }) => {
    await seed()
    const token = (await client.post('/auth/login').json(ADMIN)).body().data.token
    const res = await client
      .patch('/company/hero')
      .bearerToken(token)
      .json({ serviceArea: 'Warwick, RI', aboutEs: 'Pintamos casas', aboutEn: '' })
    res.assertStatus(200)
    assert.equal(res.body().data.serviceArea, 'Warwick, RI')
    const { seo } = (await client.get('/public/companies/acme')).body().data
    assert.equal(seo.es.about, 'Pintamos casas')
    assert.include(seo.es.title, 'en Warwick, RI')
    assert.isNull(seo.en.about)
    assert.include(seo.en.description, 'Painting in Warwick, RI')
    const long = await client
      .patch('/company/hero')
      .bearerToken(token)
      .json({ aboutEn: 'x'.repeat(1501) })
    long.assertStatus(422)
  })
})
