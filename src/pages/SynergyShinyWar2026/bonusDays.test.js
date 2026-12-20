import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getCurrentBonusDays } from './bonusDays.js'

test('bonus days start at UTC+14 midnight and end at UTC-12 midnight', () => {
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-02T09:59:59Z')), [])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-02T10:00:00Z')), ['fishingFriday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-04T11:59:59Z')), ['fishingFriday', 'singleSaturdays', 'safariSunday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-04T12:00:00Z')), ['singleSaturdays', 'safariSunday'])
})

test('all bonus days in the time-zone range are shown, including the middle day', () => {
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-04T10:00:00Z')), [
    'fishingFriday', 'singleSaturdays', 'safariSunday',
  ])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-06T10:00:00Z')), [
    'safariSunday', 'typeMatchTuesdays',
  ])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-08T12:00:00Z')), [])
})
