import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getBonusDayTimers, getCurrentBonusDays, getTypeMatchTuesdayWeek } from './bonusDays.js'

test('displays the current Tuesday types until the bonus window ends', () => {
  const weeks = [
    { date: '2026-12-29', types: ['Dark', 'Ice'] },
    { date: '2027-01-05', types: [] },
  ]
  assert.equal(getTypeMatchTuesdayWeek(weeks, new Date('2026-12-28T18:00:00Z')), weeks[0])
  assert.equal(getTypeMatchTuesdayWeek(weeks, new Date('2026-12-30T05:59:59Z')), weeks[0])
  assert.equal(getTypeMatchTuesdayWeek(weeks, new Date('2026-12-30T06:00:00Z')), weeks[1])
})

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

test('timers count down to the next start, including the weekly rollover', () => {
  const timers = getBonusDayTimers(new Date('2026-07-02T17:59:59Z'))
  assert.deepEqual(timers.find(timer => timer.key === 'fishingFriday'), {
    key: 'fishingFriday', active: false, remaining: 1000,
  })
  const afterEnd = getBonusDayTimers(new Date('2026-07-04T06:00:00Z'))
  assert.deepEqual(afterEnd.find(timer => timer.key === 'fishingFriday'), {
    key: 'fishingFriday', active: false, remaining: (5 * 24 + 12) * 60 * 60 * 1000,
  })
})

test('timers count down overlapping active days through their exact end', () => {
  const start = getBonusDayTimers(new Date('2026-07-02T18:00:00Z'))
  assert.deepEqual(start.find(timer => timer.key === 'fishingFriday'), {
    key: 'fishingFriday', active: true, remaining: 36 * 60 * 60 * 1000,
  })
  const overlap = getBonusDayTimers(new Date('2026-07-04T05:59:59Z'))
  assert.deepEqual(overlap.filter(timer => timer.active).map(timer => [timer.key, timer.remaining]), [
    ['fishingFriday', 1000],
    ['singleSaturdays', (24 * 60 * 60 + 1) * 1000],
  ])
})

test('timer activity matches the current bonus banner throughout the week', () => {
  const start = Date.parse('2026-07-01T00:00:00Z')
  for (let hour = 0; hour < 7 * 24; hour++) {
    const now = new Date(start + hour * 60 * 60 * 1000)
    const active = getBonusDayTimers(now).filter(timer => timer.active).map(timer => timer.key).sort()
    assert.deepEqual(active, getCurrentBonusDays(now).sort(), now.toISOString())
  }
})

test('timers list active bonuses first, then upcoming bonuses by nearest start', () => {
  const timers = getBonusDayTimers(new Date('2026-07-04T00:00:00Z'))
  assert.deepEqual(timers.map(timer => [timer.key, timer.active]), [
    ['fishingFriday', true],
    ['singleSaturdays', true],
    ['safariSunday', false],
    ['typeMatchTuesdays', false],
  ])
})
