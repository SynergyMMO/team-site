import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { collectEvolutionKeys } from './evolutionKeys.js'
import { normalizePokemonKey } from './seasonalExclusives.js'

const data = JSON.parse(readFileSync(new URL('../../data/pokemmo_data/pokemon-data.json', import.meta.url), 'utf8'))
const pokemonByKey = new Map(Object.entries(data).map(([key, pokemon]) => [
  normalizePokemonKey(key),
  { data: pokemon },
]))

test('includes pre-evolutions when searching for a final evolution', () => {
  assert.deepEqual([...collectEvolutionKeys('lopunny', pokemonByKey)], ['lopunny', 'buneary'])
  assert.deepEqual([...collectEvolutionKeys('mr-mime', pokemonByKey)], ['mr-mime', 'mime-jr'])
  assert.deepEqual([...collectEvolutionKeys('raichu', pokemonByKey)], ['raichu', 'pikachu', 'pichu'])
})

test('includes descendants and ancestors without including sibling branches', () => {
  assert.deepEqual([...collectEvolutionKeys('pikachu', pokemonByKey)], ['pikachu', 'raichu', 'pichu'])
  assert.deepEqual([...collectEvolutionKeys('vaporeon', pokemonByKey)], ['vaporeon', 'eevee'])
  assert.ok(collectEvolutionKeys('eevee', pokemonByKey).has('vaporeon'))
})

test('handles missing and cyclic evolution links', () => {
  const entries = new Map([
    ['a', { data: { evolves_from_species: { name: 'b' }, evolutions: [{ name: 'missing' }] } }],
    ['b', { data: { evolves_from_species: { name: 'a' } } }],
  ])
  assert.deepEqual([...collectEvolutionKeys('a', entries)], ['a', 'b'])
  assert.deepEqual([...collectEvolutionKeys('missing', entries)], [])
})
