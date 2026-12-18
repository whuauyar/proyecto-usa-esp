import { test } from 'node:test'
import assert from 'node:assert/strict'
import { containRect } from './favicon.ts'

test('containRect: logo apaisado ocupa el ancho y se centra en vertical', () => {
  assert.deepEqual(containRect(400, 100, 64), { x: 0, y: 24, width: 64, height: 16 })
})

test('containRect: logo vertical ocupa el alto y se centra en horizontal', () => {
  assert.deepEqual(containRect(100, 200, 64), { x: 16, y: 0, width: 32, height: 64 })
})

test('containRect: logo cuadrado llena el icono', () => {
  assert.deepEqual(containRect(500, 500, 64), { x: 0, y: 0, width: 64, height: 64 })
})

test('containRect: medidas inválidas no rompen', () => {
  assert.deepEqual(containRect(0, 0, 64), { x: 0, y: 0, width: 64, height: 64 })
})
