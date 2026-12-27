import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMicrosoftPersonal, providerFor, providerOfHost } from './mailProviders.ts'

test('detecta el proveedor por el correo', () => {
  assert.equal(providerFor('A@Gmail.com'), 'gmail')
  assert.equal(providerFor('a@yahoo.com.mx'), 'yahoo')
  assert.equal(providerFor('a@icloud.com'), 'icloud')
  assert.equal(providerFor('a@empresa.com'), null)
  assert.equal(providerFor('sin-arroba'), null)
})

test('Hotmail y Outlook personal no sirven; un dominio propio sí', () => {
  assert.ok(isMicrosoftPersonal('x@hotmail.com'))
  assert.ok(isMicrosoftPersonal('x@outlook.es'))
  assert.ok(!isMicrosoftPersonal('x@outlook-empresa.com'))
})

test('reconoce el servidor guardado', () => {
  assert.equal(providerOfHost('smtp.gmail.com', 587), 'gmail')
  assert.equal(providerOfHost('smtp.gmail.com', 465), 'other')
})
