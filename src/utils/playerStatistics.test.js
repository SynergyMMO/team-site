import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getMostInWeek } from './mostInWeek.js'

test('returns the Pokemon and date range for the best 7-day period', () => {
  const result = getMostInWeek([
    { Pokemon: 'Pikachu', date_caught: '2026-01-01T00:00:00Z' },
    { Pokemon: 'Eevee', date_caught: '2026-01-03T00:00:00Z' },
    { Pokemon: 'Sunkern', date_caught: '2026-01-05T00:00:00Z' },
  ])

  assert.equal(result.count, 3)
  assert.deepEqual(result.pokemons, ['Pikachu', 'Eevee', 'Sunkern'])
  assert.deepEqual(result.range, {
    firstDate: '2026-01-01T00:00:00.000Z',
    lastDate: '2026-01-05T00:00:00.000Z',
    days: 5,
  })
})

test('ignores entries without valid caught dates', () => {
  assert.deepEqual(getMostInWeek([
    { Pokemon: 'Pikachu', date_caught: 'not-a-date' },
    { Pokemon: 'Eevee' },
  ]), { count: 0, pokemons: [], range: null })
})
