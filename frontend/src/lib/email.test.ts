import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkEmailList, isEmail } from './email.ts'

test('isEmail: acepta correos normales', () => {
  for (const ok of ['steve@buildxri.com', ' Steve@BuildXRI.com ', 'a.b+c@mail.co.uk', "o'neil@x-y.us", 'a_b@1stop.com'])
    assert.equal(isEmail(ok), true, ok)
})

test('isEmail: rechaza formatos incorrectos', () => {
  const bad = ['', 'steve', 'steve@', '@x.com', 'steve@buildxri', 'steve@buildxri.c', 'steve@.com', 'steve@x..com', 'a..b@x.com', '.a@x.com', 'a.@x.com', 'a b@x.com', 'a@b@x.com', 'a@x.com.', 'a@-x.com', 'peña@x.com', 'a@x.c0m1', `${'a'.repeat(250)}@x.com`]
  for (const value of bad) assert.equal(isEmail(value), false, value)
})

test('checkEmailList: varios correos, vacío y máximo', () => {
  assert.equal(checkEmailList('a@x.com, b@y.com; c@z.com,'), null)
  assert.equal(checkEmailList(''), null)
  assert.deepEqual(checkEmailList(' , ', { required: true }), { kind: 'required' })
  assert.deepEqual(checkEmailList('a@x.com, malo'), { kind: 'invalid', email: 'malo' })
  assert.deepEqual(checkEmailList('a@x.com b@y.com'), { kind: 'invalid', email: 'a@x.com b@y.com' })
  assert.deepEqual(checkEmailList(Array.from({ length: 11 }, (_, i) => `a${i}@x.com`).join(',')), { kind: 'max', max: 10 })
})
