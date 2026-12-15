import { test } from '@japa/runner'
import sharp from 'sharp'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import Company from '#models/company'
import User from '#models/user'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import { parseEmbedUrl } from '#services/hero'

const ADMIN_A = { email: 'a@acme.test', password: 'Secret123!' }
const ADMIN_B = { email: 'b@blue.test', password: 'Secret123!' }
const SUPER = { email: 'root@local.test', password: 'Secret123!' }

// JPEG real (las imágenes se procesan con sharp)
const JPG = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#cc3300' } })
  .jpeg()
  .toBuffer()
// PNG real de 1x1 (el detector de tipo de Adonis necesita la cabecera completa)
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(64)])
const FAKE = Buffer.from('<html><script>alert(1)</script></html>'.padEnd(80, ' '))

async function seed() {
  const a = await Company.create({ name: 'Acme', slug: 'acme', primaryColor: '#1F5C99' })
  const b = await Company.create({ name: 'Blue', slug: 'blue', primaryColor: '#1F5C99' })
  await User.create({ ...ADMIN_A, fullName: 'A', role: 'company_admin', companyId: a.id })
  await User.create({ ...ADMIN_B, fullName: 'B', role: 'company_admin', companyId: b.id })
  await User.create({ ...SUPER, fullName: 'S', role: 'superadmin', companyId: null })
  const job = await Job.create({ companyId: a.id, name: 'Obra' })
  const publicPhoto = await JobPhoto.create({ companyId: a.id, jobId: job.id, path: 'a/p.jpg', isPublic: true, position: 1 })
  const privatePhoto = await JobPhoto.create({ companyId: a.id, jobId: job.id, path: 'a/q.jpg', isPublic: false, position: 2 })
  const jobB = await Job.create({ companyId: b.id, name: 'Obra B' })
  const photoB = await JobPhoto.create({ companyId: b.id, jobId: jobB.id, path: 'b/p.jpg', isPublic: true, position: 1 })
  return { a, b, publicPhoto, privatePhoto, photoB }
}

const login = async (client: any, who: typeof ADMIN_A) =>
  (await client.post('/auth/login').json(who)).body().data.token as string

test.group('Cabecera de la página pública (hero)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => {
    drive.fake('fs')
    return () => drive.restore('fs')
  })

  test('enlaces de YouTube y Vimeo válidos e inválidos', ({ assert }) => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?t=3',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ]) {
      const e = parseEmbedUrl(url)
      assert.equal(e?.provider, 'youtube', url)
      assert.equal(e?.embedUrl.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'), true)
    }
    assert.equal(parseEmbedUrl('https://vimeo.com/76979871')?.id, '76979871')
    assert.equal(parseEmbedUrl('https://player.vimeo.com/video/76979871')?.provider, 'vimeo')
    for (const bad of [
      'https://evil.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
      'javascript:alert(1)',
      'https://www.youtube.com/watch?v=short',
      'https://vimeo.com/channels/staff',
      'no es un enlace',
    ]) {
      assert.isNull(parseEmbedUrl(bad), bad)
    }
  })

  test('valida tipo real y tamaño de los archivos', async ({ client, assert }) => {
    await seed()
    const token = await login(client, ADMIN_A)

    // Extensión de imagen pero contenido HTML
    const fake = await client.post('/company/hero/bg-image').bearerToken(token).file('file', FAKE, { filename: 'x.jpg' })
    fake.assertStatus(422)
    assert.equal(fake.body().errors[0].field, 'file')

    // Video subido en el slot de imagen (extensión no admitida)
    ;(await client.post('/company/hero/bg-image').bearerToken(token).file('file', MP4, { filename: 'v.mp4' })).assertStatus(422)
    // Imagen con extensión .mp4 en el slot de video: la firma no coincide
    ;(await client.post('/company/hero/bg-video').bearerToken(token).file('file', JPG, { filename: 'v.mp4' })).assertStatus(422)
    // Más de 20 MB (límite de subida)
    const big = Buffer.concat([JPG, Buffer.alloc(20 * 1024 * 1024 + 10)])
    ;(await client.post('/company/hero/media-image').bearerToken(token).file('file', big, { filename: 'big.jpg' })).assertStatus(422)
    // Slot inexistente
    ;(await client.post('/company/hero/otro').bearerToken(token).file('file', JPG, { filename: 'a.jpg' })).assertStatus(404)

    // Correctos: PNG con nombre .png y MP4
    const img = await client.post('/company/hero/bg-image').bearerToken(token).file('file', PNG, { filename: 'fondo.png' })
    img.assertStatus(200)
    const vid = await client.post('/company/hero/bg-video').bearerToken(token).file('file', MP4, { filename: 'clip.mp4' })
    vid.assertStatus(200)
    const company = await Company.findByOrFail('slug', 'acme')
    assert.match(company.heroBgImagePath!, /^companies\/\d+\/hero\/bg-image-.+\.png$/)
    assert.isTrue(await drive.use().exists(company.heroBgVideoPath!))

    // Reemplazar borra el archivo anterior
    const previous = company.heroBgImagePath!
    await client.post('/company/hero/bg-image').bearerToken(token).file('file', JPG, { filename: 'otro.jpg' })
    assert.isFalse(await drive.use().exists(previous))
  })

  test('ajustes: coherencia, enlace de video y fotos del portafolio', async ({ client, assert }) => {
    const { publicPhoto, privatePhoto, photoB } = await seed()
    const token = await login(client, ADMIN_A)
    const patch = (body: object) => client.patch('/company/hero').bearerToken(token).json(body)

    ;(await patch({ bgType: 'video' })).assertStatus(422) // sin video subido
    ;(await patch({ overlay: 95 })).assertStatus(422)
    ;(await patch({ bgPhotoId: privatePhoto.id, bgType: 'image' })).assertStatus(422) // no pública
    ;(await patch({ bgPhotoId: photoB.id, bgType: 'image' })).assertStatus(422) // de otra empresa
    const bad = await patch({ mediaType: 'embed', embedUrl: 'https://evil.com/v/1' })
    bad.assertStatus(422)
    assert.equal(bad.body().errors[0].field, 'embedUrl')

    const ok = await patch({
      bgType: 'image',
      bgPhotoId: publicPhoto.id,
      overlay: 55,
      mediaType: 'embed',
      embedUrl: 'https://youtu.be/dQw4w9WgXcQ',
      logoBackground: 'dark',
    })
    ok.assertStatus(200)
    assert.equal(ok.body().data.embedUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    assert.equal(ok.body().data.preview.background.imageUrl, publicPhoto.publicUrl)
  })

  test('solo el admin de la empresa (o el superadmin) puede editar', async ({ client, assert }) => {
    const { a } = await seed()
    ;(await client.patch('/company/hero').json({ overlay: 10 })).assertStatus(401)
    const tokenB = await login(client, ADMIN_B)
    // B edita la suya, no la de A
    ;(await client.patch('/company/hero').bearerToken(tokenB).json({ overlay: 10 })).assertStatus(200)
    ;(await client.patch(`/admin/companies/${a.id}/hero`).bearerToken(tokenB).json({ overlay: 10 })).assertStatus(403)
    await a.refresh()
    assert.equal(a.heroOverlay, 45)

    const tokenS = await login(client, SUPER)
    ;(await client.patch(`/admin/companies/${a.id}/hero`).bearerToken(tokenS).json({ overlay: 70 })).assertStatus(200)
    ;(await client.post(`/admin/companies/${a.id}/hero/media-image`).bearerToken(tokenS).file('file', JPG, { filename: 'm.jpg' })).assertStatus(200)
    await a.refresh()
    assert.equal(a.heroOverlay, 70)
    assert.isNotNull(a.heroMediaImagePath)
    // El superadmin no tiene empresa: /company/hero no es para él
    ;(await client.get('/company/hero').bearerToken(tokenS)).assertStatus(403)
  })

  test('la página pública solo expone URLs públicas del hero', async ({ client, assert }) => {
    await seed()
    const token = await login(client, ADMIN_A)
    await client.post('/company/hero/bg-image').bearerToken(token).file('file', JPG, { filename: 'f.jpg' })
    await client.post('/company/hero/bg-video').bearerToken(token).file('file', MP4, { filename: 'v.mp4' })
    await client.patch('/company/hero').bearerToken(token).json({ bgType: 'video', overlay: 30 })
    const company = await Company.findByOrFail('slug', 'acme')

    const res = await client.get('/public/companies/acme')
    const hero = res.body().data.hero
    assert.equal(hero.background.type, 'video')
    assert.equal(hero.overlay, 30)
    assert.match(hero.background.videoUrl, /\/public\/companies\/acme\/hero\/bg-video\?v=/)
    assert.match(hero.background.posterUrl, /\/public\/companies\/acme\/hero\/bg-image\?v=/)
    const raw = JSON.stringify(hero)
    assert.notInclude(raw, company.heroBgVideoPath!)
    assert.notInclude(raw, 'PhotoId')

    const file = await client.get('/public/companies/acme/hero/bg-video')
    file.assertStatus(200)
    file.assertHeader('content-type', 'video/mp4')
    const partial = await client.get('/public/companies/acme/hero/bg-video').header('range', 'bytes=0-9')
    partial.assertStatus(206)
    assert.match(String(partial.header('content-range')), /^bytes 0-9\/\d+$/)
    ;(await client.get('/public/companies/acme/hero/media-video')).assertStatus(404)

    company.isActive = false
    await company.save()
    ;(await client.get('/public/companies/acme/hero/bg-video')).assertStatus(404)
  })
})
