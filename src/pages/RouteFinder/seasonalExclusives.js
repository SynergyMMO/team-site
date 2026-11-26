export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter']

export function normalizeSeason(value) {
  const season = String(value || '').trim().toLowerCase()
  if (season === 'spring') return 'Spring'
  if (season === 'summer') return 'Summer'
  if (season === 'autumn' || season === 'fall') return 'Autumn'
  if (season === 'winter') return 'Winter'
  if (season === 'any') return 'Any'
  return 'Any'
}

export function normalizePokemonKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, '')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .replace(/[\u2640]/g, 'f')
    .replace(/[\u2642]/g, 'm')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function getHordeType(encounter) {
  if (encounter?.is_horde_5x) return '5x'
  if (encounter?.is_horde_3x) return '3x'
  return 'none'
}

export function buildSeasonalExclusives(pokemonEntries) {
  const exclusives = Object.fromEntries(SEASONS.map(season => [season, []]))
  const entries = [...pokemonEntries]
  const entryByKey = new Map()
  const keyByName = new Map()
  const familyLinks = new Map()
  const hordeSeasonsByKey = new Map()
  const hordeEncountersByKey = new Map()
  const parentsByKey = new Map()

  for (const pokemon of entries) {
    const key = pokemon.key || normalizePokemonKey(pokemon.name || pokemon.displayName)
    entryByKey.set(key, pokemon)
    keyByName.set(normalizePokemonKey(key), key)
    keyByName.set(normalizePokemonKey(pokemon.name || pokemon.displayName), key)
    keyByName.set(normalizePokemonKey(pokemon.displayName), key)
    familyLinks.set(key, new Set())
    parentsByKey.set(key, new Set())

    const encounters = Array.isArray(pokemon.data?.location_area_encounters)
      ? pokemon.data.location_area_encounters
      : []
    const hordeEncounters = encounters.filter(encounter => getHordeType(encounter) !== 'none')
    hordeEncountersByKey.set(key, hordeEncounters)
    hordeSeasonsByKey.set(key, new Set(hordeEncounters.map(encounter => normalizeSeason(encounter.season))))
  }

  entries.forEach(pokemon => {
    const key = pokemon.key || normalizePokemonKey(pokemon.name || pokemon.displayName)
    const evolutions = Array.isArray(pokemon.data?.evolutions) ? pokemon.data.evolutions : []

    evolutions.forEach(evolution => {
      const evolvedKey = keyByName.get(normalizePokemonKey(evolution.name))
      if (!evolvedKey || !entryByKey.has(evolvedKey)) return
      familyLinks.get(key).add(evolvedKey)
      familyLinks.get(evolvedKey).add(key)
      parentsByKey.get(evolvedKey).add(key)
    })
  })

  const getEvolutionDepth = (key, ancestors = new Set()) => {
    if (ancestors.has(key)) return 0
    const parents = parentsByKey.get(key)
    if (parents.size === 0) return 0
    const nextAncestors = new Set(ancestors)
    nextAncestors.add(key)
    return Math.max(...[...parents].map(parent => 1 + getEvolutionDepth(parent, nextAncestors)))
  }

  const visited = new Set()
  familyLinks.forEach((_, key) => {
    if (visited.has(key)) return

    const family = []
    const queue = [key]
    const familySeasons = new Set()

    while (queue.length > 0) {
      const currentKey = queue.pop()
      if (visited.has(currentKey)) continue
      visited.add(currentKey)
      family.push(currentKey)
      hordeSeasonsByKey.get(currentKey).forEach(season => familySeasons.add(season))
      familyLinks.get(currentKey).forEach(linkedKey => {
        if (!visited.has(linkedKey)) queue.push(linkedKey)
      })
    }

    if (familySeasons.size !== 1) return

    const [season] = familySeasons
    if (!SEASONS.includes(season)) return
    const eligibleMembers = family.filter(memberKey => {
      const memberSeasons = hordeSeasonsByKey.get(memberKey)
      return memberSeasons.size === 1 && memberSeasons.has(season)
    })
    if (eligibleMembers.length === 0) return

    eligibleMembers.sort((left, right) =>
      getEvolutionDepth(right) - getEvolutionDepth(left) ||
      entryByKey.get(left).displayName.localeCompare(entryByKey.get(right).displayName)
    )

    const representativeKey = eligibleMembers[0]
    const representative = entryByKey.get(representativeKey)
    exclusives[season].push({
      key: representativeKey,
      name: representative.displayName,
      encounters: hordeEncountersByKey.get(representativeKey)
        .filter(encounter => normalizeSeason(encounter.season) === season),
    })
  })

  SEASONS.forEach(season => exclusives[season].sort((a, b) => a.name.localeCompare(b.name)))
  return exclusives
}
