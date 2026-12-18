import { test } from 'node:test'
import assert from 'node:assert/strict'
import { followHeaderDate } from './lineDates.ts'

test('lines without a date or with the old header date follow the header', () => {
  const lines = [
    { lineDate: '2026-12-18' },
    { lineDate: null },
    { lineDate: '2026-11-02' },
    { lineDate: null, isSectionHeader: true },
  ]
  assert.deepEqual(followHeaderDate(lines, '2026-12-18', '2026-12-20'), [
    { lineDate: '2026-12-20' },
    { lineDate: '2026-12-20' },
    { lineDate: '2026-11-02' },
    { lineDate: null, isSectionHeader: true },
  ])
})

test('same date returns the same array', () => {
  const lines = [{ lineDate: '2026-12-18' }]
  assert.equal(followHeaderDate(lines, '2026-12-18', '2026-12-18'), lines)
})

test('clearing the header date clears the lines that followed it', () => {
  assert.deepEqual(followHeaderDate([{ lineDate: '2026-12-18' }], '2026-12-18', ''), [{ lineDate: null }])
})
