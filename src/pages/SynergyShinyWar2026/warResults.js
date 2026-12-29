import { calculateShinyPointBreakdown } from '../../utils/points.js'
import pokemonData from '../../data/pokemmo_data/pokemon-data.json' with { type: 'json' }
import { WAR_BONUS_DAYS } from './bonusDays.js'

const START = Date.UTC(2026, 11, 25)
const END = Date.UTC(2027, 0, 9)
const DAY_MS = 24 * 60 * 60 * 1000
const SHOWCASE_TIME_OFFSET = 8 * 60 * 60 * 1000
const MYSTERY_BALL_POINTS = 3
const POKEDEX_ENTRY_BONUS_POINTS = 10
const EGG_BASE_POINTS = 30

function getWarDate(shiny) {
  const date = shiny.date_caught || shiny.Date || shiny['Caught Date'] || shiny.Caught
  // Showcase timestamps store PST wall-clock time with a UTC suffix.
  const caught = new Date(date).getTime() + SHOWCASE_TIME_OFFSET
  return Number.isFinite(caught) ? new Date(caught).toISOString().slice(0, 10) : null
}

function getPokemonTypes(name) {
  const key = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[.'’]/g, '')
  return (pokemonData[key]?.types || []).map(type => String(type).toLowerCase())
}

export function isWarShiny(shiny) {
  if (shiny['2026 Team War'] === 'Yes') return true
  if (shiny['2026 Team War'] === 'No') return false
  const date = getWarDate(shiny)
  const caught = date ? new Date(`${date}T00:00:00Z`).getTime() : NaN
  return Boolean(date && caught >= START && caught < END)
}

export function buildTeamRoster(team, hits = null) {
  const captain = team.captain.trim().toLowerCase()
  const members = new Map()
  for (const name of [team.captain, ...team.players]) {
    const trimmed = name.trim()
    const key = trimmed.toLowerCase()
    if (key && !members.has(key)) {
      members.set(key, { name: trimmed, captain: key === captain, points: hits ? 0 : null })
    }
  }
  if (hits) {
    for (const hit of hits) {
      const member = members.get(hit.player.trim().toLowerCase())
      if (hit.team === team.id && member) member.points += hit.points
    }
  }
  return [...members.values()].sort((a, b) => b.points - a.points)
}

export function buildMvpRanking(hits) {
  const members = new Map()
  for (const hit of hits) {
    const key = `${hit.team}:${hit.player.trim().toLowerCase()}`
    if (!members.has(key)) {
      members.set(key, { key, name: hit.player.trim(), team: hit.team, points: 0, hits: [] })
    }
    const member = members.get(key)
    member.points += hit.points
    member.hits.push(hit)
  }
  return [...members.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
}

export function buildWarResults(database, teams, tierPoints, tierLookup, exampleHits = [], pokedexEntryBonus = [], typeMatchTuesdayWeeks = []) {
  const players = new Map(
    Object.entries(database).map(([name, data]) => [name.trim().toLowerCase(), { name, data }])
  )
  const warTierPoints = { ...tierPoints, 'Tier 3': 25 }
  const pokedexEntryBonusPokemon = new Set(pokedexEntryBonus.map(name => name.toLowerCase()))
  const hits = exampleHits.map((hit, index) => ({
    ...hit,
    id: `example-${index}`,
    example: true,
  }))

  for (const team of teams) {
    const members = new Set(
      [...team.players, team.captain].map(name => name.trim().toLowerCase()).filter(Boolean)
    )
    for (const member of members) {
      const player = players.get(member)
      if (!player) continue

      for (const [id, shiny] of Object.entries(player.data.shinies || {})) {
        if (!shiny.Pokemon || !isWarShiny(shiny)) continue
        let breakdown
        if (shiny.Safari?.toLowerCase() === 'yes' && shiny.Sold?.toLowerCase() === 'yes') {
          breakdown = [{ source: 'Flee', points: 1 }]
        } else if (shiny.Sold?.toLowerCase() === 'yes' || shiny.Flee?.toLowerCase() === 'yes') {
          breakdown = calculateShinyPointBreakdown(shiny, warTierPoints, tierLookup)
        } else if (shiny.MysteriousBall?.toLowerCase() === 'yes') {
          breakdown = [{ source: 'MysteriousBall', points: MYSTERY_BALL_POINTS }]
        } else {
          const hasHigherPriorityReplacementScore = ['Legendary', 'Alpha', 'Costumed']
            .some(trait => shiny[trait]?.toLowerCase() === 'yes')
          if (shiny.Egg?.toLowerCase() === 'yes' && !hasHigherPriorityReplacementScore) {
            const tier = tierLookup[shiny.Pokemon.toLowerCase()]
            const tierScore = warTierPoints[tier] || 0
            breakdown = [{ source: tierScore > EGG_BASE_POINTS ? tier : 'Egg', points: Math.max(EGG_BASE_POINTS, tierScore) }]
          } else {
            breakdown = calculateShinyPointBreakdown(shiny, warTierPoints, tierLookup)
          }
          if (pokedexEntryBonusPokemon.has(shiny.Pokemon.toLowerCase())) {
            breakdown.push({ source: 'PokedexEntry', points: POKEDEX_ENTRY_BONUS_POINTS })
          }
          for (const bonus of WAR_BONUS_DAYS) {
            if (shiny[bonus.field]?.toLowerCase() === 'yes') {
              let points = bonus.points
              if (bonus.key === 'typeMatchTuesdays') {
                const caughtDate = getWarDate(shiny)
                const caughtDay = caughtDate ? Date.parse(`${caughtDate}T00:00:00Z`) : NaN
                // Date-only catches can fall on either side of the 36-hour bonus window.
                const week = typeMatchTuesdayWeeks.find(({ date }) =>
                  Math.abs(caughtDay - Date.parse(`${date}T00:00:00Z`)) <= DAY_MS
                )
                if (week) {
                  const matchingTypes = new Set(
                    getPokemonTypes(shiny.Pokemon).filter(type =>
                      week.types.some(weekType => String(weekType).toLowerCase() === type)
                    )
                  )
                  points = Math.max(1, matchingTypes.size) * bonus.points
                }
              }
              if (points > 0) breakdown.push({ source: bonus.key, points })
            }
          }
        }
        const points = breakdown.reduce((total, entry) => total + entry.points, 0)
        hits.push({
          id: `${team.id}-${member}-${id}`,
          team: team.id,
          player: player.name,
          pokemon: shiny.Pokemon,
          points,
          breakdown,
        })
      }
    }
  }

  hits.sort((a, b) => b.points - a.points)
  return {
    hits,
    teams: teams.map(team => ({
      ...team,
      points: hits.filter(hit => hit.team === team.id).reduce((total, hit) => total + hit.points, 0),
      roster: buildTeamRoster(team, hits),
    })),
  }
}
