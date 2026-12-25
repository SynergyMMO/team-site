import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getCurrentBonusDays } from './bonusDays.js'

test('bonus days start at UTC+6 midnight and end at UTC-6 midnight', () => {
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-02T17:59:59Z')), [])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-02T18:00:00Z')), ['fishingFriday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-03T05:59:59Z')), ['fishingFriday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-04T05:59:59Z')), ['fishingFriday', 'singleSaturdays'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-04T06:00:00Z')), ['singleSaturdays'])
})

test('each bonus day is active for the 36-hour UTC+6 to UTC-6 range', () => {
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-03T17:59:59Z')), ['fishingFriday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-03T18:00:00Z')), ['fishingFriday', 'singleSaturdays'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-04T18:00:00Z')), ['singleSaturdays', 'safariSunday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-05T18:00:00Z')), ['safariSunday'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-07T18:00:00Z')), ['typeMatchTuesdays'])
  assert.deepEqual(getCurrentBonusDays(new Date('2026-07-08T06:00:00Z')), [])
})
