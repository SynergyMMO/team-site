import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expandEncounterSeasons } from './encounterSeasons.js'

const data = JSON.parse(readFileSync(new URL('../../data/pokemmo_data/pokemon-data.json', import.meta.url), 'utf8'))

test('combines all-season and seasonal encounters for each applicable season', () => {
  const entries = ['mr-mime', 'mime-jr'].flatMap(name =>
    data[name].location_area_encounters
      .filter(encounter => encounter.region_name === 'Kanto' && encounter.location_id === 9987)
      .map(encounter => ({ name, encounter }))
  )

  const expanded = expandEncounterSeasons(entries, 'All')
  for (const season of ['Spring', 'Summer', 'Autumn', 'Winter']) {
    const matches = expanded.filter(entry => entry.season === season)
    assert.deepEqual(matches.map(entry => entry.name).sort(), ['mime-jr', 'mr-mime'])
    assert.deepEqual(matches.map(entry => entry.encounter.rarity_day).sort(), ['5%', 'Lure'])
  }
  assert.equal(expanded.length, 8)
  assert.deepEqual(
    expandEncounterSeasons(entries, 'Spring').map(entry => [entry.name, entry.season]),
    [['mr-mime', 'Spring'], ['mime-jr', 'Spring']]
  )
})

test('does not combine different locations, methods, or horde sizes', () => {
  const encounter = { region_name: 'Kanto', location_id: 1, type: 'Grass', season: 'Spring' }
  const entries = [
    { encounter },
    { encounter: { ...encounter, season: 'Any', location_id: 2 } },
    { encounter: { ...encounter, season: 'Any', type: 'Water' } },
    { encounter: { ...encounter, season: 'Any', is_horde_5x: true } },
  ]
  assert.deepEqual(expandEncounterSeasons(entries, 'All').map(entry => entry.season), [
    'Spring', 'Any', 'Any', 'Any',
  ])
})

test('keeps an all-season encounter available when the selected season has no seasonal encounter', () => {
  const encounter = { region_name: 'Kanto', location_id: 1, type: 'Grass' }
  const entries = [
    { encounter: { ...encounter, season: 'Spring' } },
    { encounter: { ...encounter, season: 'Any' } },
  ]
  assert.deepEqual(expandEncounterSeasons(entries, 'Winter').map(entry => entry.season), ['Any'])
  assert.deepEqual(expandEncounterSeasons(entries, 'All').map(entry => entry.season), [
    'Spring', 'Spring', 'Summer', 'Autumn', 'Winter',
  ])
})
