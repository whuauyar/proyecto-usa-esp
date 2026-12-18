import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heroPhotoUrls, isHeroCategory, randomIndex } from './heroSlides.ts'

const categories = [
  { id: 1, slug: 'interior', nameEs: 'Interior', nameEn: 'Interior' },
  { id: 2, slug: 'exteriores', nameEs: 'Exteriores', nameEn: 'EXTERIOR' },
  { id: 3, slug: 'reparaciones', nameEs: 'Reparaciones', nameEn: 'Repairs' },
  { id: 4, slug: 'cat-4', nameEs: 'Pintura Interior', nameEn: 'Interior painting' },
]

test('isHeroCategory matches only Exterior, in any case or language', () => {
  assert.equal(isHeroCategory(categories[0]), false)
  assert.equal(isHeroCategory(categories[1]), true)
  assert.equal(isHeroCategory({ id: 9, slug: 'x', nameEs: 'Éxterior ', nameEn: 'x' }), true)
  assert.equal(isHeroCategory(categories[2]), false)
  assert.equal(isHeroCategory(categories[3]), false)
})

test('heroPhotoUrls keeps only Exterior photos, prefers the large variant, no duplicates', () => {
  const gallery = [
    {
      photos: [
        { id: 1, url: '/p/1', categoryId: 1 },
        { id: 2, url: '/p/2', categoryId: 3 },
        { id: 3, url: '/p/3', categoryId: null },
      ],
    },
    {
      photos: [
        { id: 4, url: '/p/4', largeUrl: '/p/4?size=lg', categoryId: 2 },
        { id: 5, url: '/p/5', categoryId: 2 },
        { id: 5, url: '/p/5', categoryId: 2 },
      ],
    },
  ]
  assert.deepEqual(heroPhotoUrls(gallery, categories), ['/p/4?size=lg', '/p/5'])
  assert.deepEqual(heroPhotoUrls(gallery, [categories[2]]), [])
  assert.deepEqual(heroPhotoUrls([], categories), [])
})

test('randomIndex never repeats the current photo', () => {
  assert.equal(randomIndex(0), -1)
  assert.equal(randomIndex(1, 0), 0)
  for (let cur = 0; cur < 5; cur++) {
    for (const r of [0, 0.2, 0.5, 0.99]) {
      const next = randomIndex(5, cur, () => r)
      assert.notEqual(next, cur)
      assert.ok(next >= 0 && next < 5)
    }
  }
  assert.equal(randomIndex(4, -1, () => 0.99), 3)
})
