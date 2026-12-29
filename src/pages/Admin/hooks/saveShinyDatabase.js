import { API } from '../../../api/endpoints.js'
import warData from '../../../data/synergy-shiny-war-2026.json'
import tierPokemon from '../../../data/tier_pokemon.json'
import tierPoints from '../../../data/tier_points.json'
import { buildWarResults } from '../../SynergyShinyWar2026/warResults.js'

const tierLookup = Object.fromEntries(
  Object.entries(tierPokemon).flatMap(([tier, names]) =>
    names.map(name => [name.toLowerCase(), tier])
  )
)

export async function saveShinyDatabase(payload) {
  const results = {
    generatedAt: new Date().toISOString(),
    ...buildWarResults(
      payload.data,
      warData.teams,
      tierPoints,
      tierLookup,
      warData.exampleHits,
      warData.pokedexEntryBonus,
      warData.typeMatchTuesdayWeeks
    ),
  }
  const response = await fetch(API.updateDatabase, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(`POST ${API.updateDatabase} failed: ${response.status}`)
  const result = await response.json()
  if (!result.success) return result

  try {
    const resultsResponse = await fetch(API.updateShinyWarResults, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: payload.username, password: payload.password, data: results }),
    })
    if (!resultsResponse.ok) throw new Error(`POST ${API.updateShinyWarResults} failed: ${resultsResponse.status}`)
    const saved = await resultsResponse.json()
    if (!saved.success) throw new Error(saved.error || 'Shiny War results were rejected')
  } catch (err) {
    console.error('Database saved, but Shiny War results could not be published:', err)
    return {
      success: false,
      databaseSaved: true,
      error: 'Database saved, but Shiny War results were not updated. Reload the admin page and save again to retry.',
    }
  }

  return result
}
