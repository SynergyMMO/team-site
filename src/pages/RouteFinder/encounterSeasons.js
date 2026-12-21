import { getHordeType, normalizeSeason, SEASONS } from './seasonalExclusives.js'

function encounterGroupKey(encounter) {
  return JSON.stringify([
    String(encounter.region_name || 'Unknown Region'),
    String(encounter.location_id || '').trim(),
    String(encounter.type || 'Unknown'),
    getHordeType(encounter),
  ])
}

export function expandEncounterSeasons(entries, seasonFilter) {
  const matchingEntries = entries
    .map(entry => ({ ...entry, season: normalizeSeason(entry.encounter.season) }))
    .filter(({ season }) => seasonFilter === 'All' || season === 'Any' || season === seasonFilter)

  const seasonalGroups = new Set(
    matchingEntries
      .filter(({ season }) => season !== 'Any')
      .map(({ encounter }) => encounterGroupKey(encounter))
  )

  return matchingEntries.flatMap(entry => {
    if (entry.season !== 'Any' || !seasonalGroups.has(encounterGroupKey(entry.encounter))) {
      return [entry]
    }

    const seasons = seasonFilter === 'All' ? SEASONS : [seasonFilter]
    return seasons.map(season => ({ ...entry, season }))
  })
}
