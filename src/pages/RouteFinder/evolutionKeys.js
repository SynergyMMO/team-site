import { normalizePokemonKey } from './seasonalExclusives.js'

export function collectEvolutionKeys(startKey, pokemonByKey) {
  const visited = new Set()
  const queue = [startKey]

  while (queue.length > 0) {
    const currentKey = queue.shift()
    if (!currentKey || visited.has(currentKey) || !pokemonByKey.has(currentKey)) continue
    visited.add(currentKey)

    const evolutions = pokemonByKey.get(currentKey).data?.evolutions
    if (Array.isArray(evolutions)) {
      evolutions.forEach((evolution) => {
        const nextKey = normalizePokemonKey(evolution?.name)
        if (nextKey && pokemonByKey.has(nextKey) && !visited.has(nextKey)) {
          queue.push(nextKey)
        }
      })
    }
  }

  let previousKey = normalizePokemonKey(pokemonByKey.get(startKey)?.data?.evolves_from_species?.name)
  while (previousKey && pokemonByKey.has(previousKey) && !visited.has(previousKey)) {
    visited.add(previousKey)
    previousKey = normalizePokemonKey(pokemonByKey.get(previousKey).data?.evolves_from_species?.name)
  }

  return visited
}
