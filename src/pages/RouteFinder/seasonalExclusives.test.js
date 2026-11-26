import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSeasonalExclusives, normalizePokemonKey } from './seasonalExclusives.js'

const pokemon = (displayName, seasons, evolutions = []) => ({
  key: normalizePokemonKey(displayName),
  name: displayName,
  displayName,
  data: {
    evolutions: evolutions.map(name => ({ name })),
    location_area_encounters: seasons.map(season => ({
      season,
      is_horde_5x: true,
    })),
  },
})

test('groups Pokemon whose hordes are restricted to one season', () => {
  const exclusives = buildSeasonalExclusives([
    pokemon('Magby', ['Summer'], ['Magmar']),
    pokemon('Magmar', ['Summer', 'Summer'], ['Magmortar']),
    pokemon('Magmortar', []),
    pokemon('Mantine', ['Autumn']),
    pokemon('Multi-season', ['Spring', 'Winter']),
    pokemon('Any-season', ['Summer', 'Any']),
    pokemon('Rufflet', ['Spring', 'Summer'], ['Braviary']),
    pokemon('Braviary', ['Spring']),
    { displayName: 'No horde', data: { location_area_encounters: [{ season: 'Spring' }] } },
  ])
  const summerNames = exclusives.Summer.map(entry => entry.name)

  assert.deepEqual(exclusives.Spring, [])
  assert.deepEqual(summerNames, ['Magmar'])
  assert.deepEqual(exclusives.Autumn.map(entry => entry.name), ['Mantine'])
  assert.deepEqual(exclusives.Winter, [])
  assert.ok(!Object.values(exclusives).flat().some(entry => entry.name === 'Braviary'))
  assert.ok(exclusives.Summer[0].encounters.every(encounter => encounter.season === 'Summer'))
})

test('groups seasonal exclusives from the Hunt Planner encounter data', () => {
  const data = requirePokemonData()
  const entries = Object.entries(data).map(([key, pokemon]) => ({
    key: normalizePokemonKey(key),
    name: pokemon.name || key,
    displayName: pokemon.name || key,
    data: pokemon,
  }))
  const exclusives = buildSeasonalExclusives(entries)
  const summerNames = exclusives.Summer.map(entry => entry.name.toLowerCase())
  const autumnNames = exclusives.Autumn.map(entry => entry.name.toLowerCase())
  const allNames = Object.values(exclusives).flat().map(entry => entry.name.toLowerCase())

  assert.ok(summerNames.includes('magmar'))
  assert.ok(!summerNames.includes('magby'))
  assert.ok(summerNames.includes('mantine'))
  assert.ok(!autumnNames.includes('mantine'))
  assert.ok(!allNames.includes('braviary'))
})

function requirePokemonData() {
  return JSON.parse(readFileSync(new URL('../../data/pokemmo_data/pokemon-data.json', import.meta.url), 'utf8'))
}
