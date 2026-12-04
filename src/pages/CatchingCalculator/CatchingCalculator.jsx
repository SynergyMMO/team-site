import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { useInGameClock } from '../../hooks/useInGameClock'
import { useOfficialEvents } from '../../hooks/useOfficialEvents'
import { getLocalPokemonGif, normalizePokemonName, onGifError } from '../../utils/pokemon'
import pokemonData from '../../data/pokemmo_data/pokemon-data.json'
import generationData from '../../data/generation.json'
import safariData from '../../data/safari_zones.json'
import catchCalculatorConfig from '../../data/catching_calculator_config.json'
import { getCatchRateByName } from '../../hooks/useCatchCalcs'
import styles from './CatchingCalculator.module.css'
import EventSwarmsTab from './EventSwarmsTab'

const MODE_ROUTE = 'route'
const MODE_POKEMON = 'pokemon'
const MODE_EGG = 'egg'
const MODE_SPECIFIC = 'specific'
const MODE_CATCH_EVENTS = 'catchEvents'
const MODE_EVENT_SWARMS = 'eventSwarms'
const VALID_MODES = new Set([
  MODE_ROUTE,
  MODE_POKEMON,
  MODE_EGG,
  MODE_SPECIFIC,
  MODE_CATCH_EVENTS,
  MODE_EVENT_SWARMS,
])

const INFO_DROPDOWN_CLOSED_KEY = 'catchcalculatorInfoClosed'
const METHOD_NORMAL = 'normal'
const METHOD_FISHING = 'fishing'
const METHOD_SURFING = 'surfing'

const PRIORITY_OVERALL = 'overall'
const PRIORITY_CHEAPEST = 'cheapest'
const PRIORITY_FASTEST = 'fastest'
const PRIORITY_HIGHEST = 'highestCatch'

const GENDER_MALE = 'male'
const GENDER_FEMALE = 'female'
const GENDER_IGNORE = 'ignore'
const CATCH_EVENT_REGEX = /\bcatch(?:ing)?\b/i
const CATCH_EVENT_TITLE_BLACKLIST = [
  'Seasonal PVE - Hidden Treasures - Main Thread',
]
const MONTH_INDEX = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
}
const BALLS = Array.isArray(catchCalculatorConfig?.balls)
  ? catchCalculatorConfig.balls.filter((ball) => ball?.enabled !== false)
  : []
const MIN_BEST_OVERALL_CHANCE = Number(catchCalculatorConfig?.thresholds?.minBestOverallChance) || 85
const FALLBACK_BEST_OVERALL_CHANCE = Number(catchCalculatorConfig?.thresholds?.fallbackBestOverallChance) || 70
const MIN_CHEAPEST_CHANCE = Number(catchCalculatorConfig?.thresholds?.minCheapestChance) || 75
const SIMILAR_CATCH_GAP_PERCENT = Number(catchCalculatorConfig?.thresholds?.similarCatchGapPercent) || 3
const TIMER_BALL_MIN_BALL_PERCENT = Number(catchCalculatorConfig?.thresholds?.['timer_ball_min_ball_%']) || 50
const LURE_ENCOUNTER_RATE_PERCENT = 4
const DUSK_BALL_INDOOR_KEYWORDS = Array.isArray(catchCalculatorConfig?.duskBall?.indoorKeywords)
  ? catchCalculatorConfig.duskBall.indoorKeywords
  : []
const DUSK_BALL_INDOOR_LOCATIONS = new Set(
  (Array.isArray(catchCalculatorConfig?.duskBall?.indoorLocations)
    ? catchCalculatorConfig.duskBall.indoorLocations
    : [])
    .map((name) => normalizeKey(name))
)

const APRICORN_BALL_IDS = BALLS.filter((ball) => ball.apricorn).map((ball) => ball.id)
const ROUTE_SUGGESTION_MIN_CHARS = Number(catchCalculatorConfig?.search?.routeSuggestionMinChars) || 2
const POKEMON_SUGGESTION_MIN_CHARS = Number(catchCalculatorConfig?.search?.pokemonSuggestionMinChars) || 2
const MAX_SUGGESTIONS = Number(catchCalculatorConfig?.search?.maxSuggestions) || 15

const POKEMON_VALUES = Object.values(pokemonData)
const POKEMON_NAME_BY_SLUG = POKEMON_VALUES.reduce((acc, pokemon) => {
  acc[normalizePokemonName(pokemon.name)] = pokemon.name
  return acc
}, {})
const POKEMON_ENCOUNTER_FALLBACK_BY_NAME = POKEMON_VALUES.reduce((acc, pokemon) => {
  const encounters = Array.isArray(pokemon?.location_area_encounters) ? pokemon.location_area_encounters : []
  const summary = {
    levels: [],
    encounterTypes: new Set(),
    rarityTypes: new Set(),
    times: new Set(),
  }

  encounters.forEach((encounter) => {
    const minLevel = Number(encounter?.min_level)
    const maxLevel = Number(encounter?.max_level)
    if (Number.isFinite(minLevel)) summary.levels.push(minLevel)
    if (Number.isFinite(maxLevel)) summary.levels.push(maxLevel)

    summary.encounterTypes.add(String(encounter?.type || ''))
    addEncounterRarityAndTimes(summary, encounter)
  })

  acc[pokemon.name] = summary
  return acc
}, {})
const SAFARI_CATCH_DATA_BY_SLUG = Object.values(safariData || {}).reduce((acc, region) => {
  const catchEntries = Object.entries(region?.catchData || {})
  catchEntries.forEach(([name, data]) => {
    const slug = normalizePokemonName(name)
    if (slug && data && typeof data === 'object') {
      acc[slug] = data
    }
  })
  return acc
}, {})
const EGG_GROUP_EXCLUDED_ROUTE_KEYWORDS = ['altering cave']

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[\u2018\u2019']/g, '')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
}

function titleCase(value) {
  return String(value || '')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function getEncounterLocationName(encounter) {
  return titleCase(String(
    encounter?.location
      || encounter?.location_name_full
      || encounter?.location_name
      || ''
  ))
}

function addEncounterRarityAndTimes(summary, encounter) {
  const legacyRarity = String(encounter?.rarity || '').trim()
  if (legacyRarity) {
    summary.rarityTypes.add(legacyRarity)
  }

  const legacyTime = String(encounter?.time || '').trim()
  if (legacyTime) {
    summary.times.add(legacyTime)
  }

  ;['morning', 'day', 'night'].forEach((period) => {
    const value = String(encounter?.[`rarity_${period}`] || '').trim()
    if (!value) return
    if (normalizeKey(value) === 'none') return

    summary.rarityTypes.add(value)
    summary.times.add(period.toUpperCase())
  })

  if (!summary.times.size) {
    summary.times.add('ALL')
  }
}

function toValidDate(year, month, day) {
  const date = new Date(year, month, day)
  return (date.getFullYear() === year && date.getMonth() === month && date.getDate() === day) ? date : null
}

function extractEventDate(title, now) {
  const dayMonthPattern = /\((?:[A-Za-z]+(?:,\s*|\s+))?(\d{1,2})(?:st|nd|rd|th)?(?:,\s*|\s+)([A-Za-z]+)\)/i
  const monthDayPattern = /\((?:[A-Za-z]+(?:,\s*|\s+))?([A-Za-z]+)(?:,\s*|\s+)(\d{1,2})(?:st|nd|rd|th)?\)/i

  let day = null
  let monthName = null
  const dayMonthMatch = String(title || '').match(dayMonthPattern)
  if (dayMonthMatch) {
    day = Number(dayMonthMatch[1])
    monthName = dayMonthMatch[2]
  } else {
    const monthDayMatch = String(title || '').match(monthDayPattern)
    if (monthDayMatch) {
      monthName = monthDayMatch[1]
      day = Number(monthDayMatch[2])
    }
  }

  if (!day || !monthName) return null
  const month = MONTH_INDEX[String(monthName).toLowerCase()]
  if (month === undefined) return null

  let year = now.getFullYear()
  if (now.getMonth() === 11 && month < now.getMonth()) year += 1
  return toValidDate(year, month, day)
}

function extractUtcTime(description) {
  let utcTimeMatch = String(description || '').match(/(\d{1,2}):(\d{2})\s*UTC\b/i)
  if (utcTimeMatch) {
    return { hours: Number(utcTimeMatch[1]), minutes: Number(utcTimeMatch[2]) }
  }

  utcTimeMatch = String(description || '').match(/(\d{1,2})\s*(AM|PM)\s*UTC\b/i)
  if (utcTimeMatch) {
    let hours = Number(utcTimeMatch[1])
    const isPM = utcTimeMatch[2].toUpperCase() === 'PM'
    if (isPM && hours < 12) hours += 12
    if (!isPM && hours === 12) hours = 0
    return { hours, minutes: 0 }
  }

  return null
}

function formatEventLocalStart(eventDate, utcTime) {
  if (!eventDate || !utcTime) return 'Start time unavailable'

  const utcDate = new Date(Date.UTC(
    eventDate.getFullYear(),
    eventDate.getMonth(),
    eventDate.getDate(),
    utcTime.hours,
    utcTime.minutes
  ))

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(utcDate)
}

function isCatchEventEnded(eventDate, utcTime, nowMs = Date.now()) {
  if (!eventDate) return false

  if (utcTime) {
    const eventDateTime = new Date(Date.UTC(
      eventDate.getFullYear(),
      eventDate.getMonth(),
      eventDate.getDate(),
      utcTime.hours,
      utcTime.minutes
    ))

    return (nowMs - eventDateTime.getTime()) >= (60 * 60 * 1000)
  }

  const dayEnd = new Date(eventDate)
  dayEnd.setHours(23, 59, 59, 999)
  return nowMs > dayEnd.getTime()
}

function extractCatchEventValidEntries(description) {
  if (typeof document === 'undefined') return []

  function parseBonusValue(value) {
    const match = String(value || '').match(/[+-]?\d+(?:\.\d+)?/)
    if (!match) return 0
    const parsed = Number(match[0])
    return Number.isFinite(parsed) ? parsed : 0
  }

  function canonicalFromText(rawValue) {
    const text = String(rawValue || '').replace(/\s+/g, ' ').trim()
    if (!text) return null

    let canonical = getCanonicalPokemonName(text)
    if (canonical) return canonical

    const tokenized = text.split(/[^a-zA-Z0-9'.-]+/).filter(Boolean)
    for (let i = 0; i < tokenized.length; i += 1) {
      canonical = getCanonicalPokemonName(tokenized[i])
      if (canonical) return canonical

      if (i < tokenized.length - 1) {
        canonical = getCanonicalPokemonName(`${tokenized[i]} ${tokenized[i + 1]}`)
        if (canonical) return canonical
      }
    }

    return null
  }

  function canonicalFromImage(row) {
    const images = Array.from(row.querySelectorAll('img'))
    const removableSuffixes = new Set(['f', 'm', 'male', 'female', 'east', 'west', 'shiny', 'normal'])

    for (const image of images) {
      const sources = [image.getAttribute('src') || '', image.getAttribute('alt') || '']

      for (const source of sources) {
        const lastSegment = String(source).split('/').pop() || ''
        const baseName = lastSegment.split('?')[0].replace(/\.[a-z0-9]+$/i, '')
        if (!baseName) continue

        const parts = baseName.toLowerCase().split('-').filter(Boolean)
        let candidate = getCanonicalPokemonName(parts.join(' '))
        if (candidate) return candidate

        while (parts.length > 1 && removableSuffixes.has(parts[parts.length - 1])) {
          parts.pop()
          candidate = getCanonicalPokemonName(parts.join(' '))
          if (candidate) return candidate
        }
      }
    }

    return null
  }

  const tempDiv = document.createElement('div')
  tempDiv.innerHTML = String(description || '')
  const tables = Array.from(tempDiv.querySelectorAll('table'))
  const seen = new Set()
  const entries = []

  tables.forEach((table) => {
    const rows = Array.from(table.querySelectorAll('tr'))
    if (!rows.length) return

    const headerRow = rows.find((row) => row.querySelectorAll('th').length > 0)
    const headers = headerRow
      ? Array.from(headerRow.querySelectorAll('th')).map((header) => normalizeKey(header.textContent || ''))
      : []
    const pokemonColFromHeader = headers.findIndex((header) => header.includes('pokemon'))
    const bonusColFromHeader = headers.findIndex((header) => header.includes('bonus'))

    rows.forEach((row) => {
      const cells = Array.from(row.querySelectorAll('td'))
      if (!cells.length) return

      let pokemonCol = pokemonColFromHeader
      let pokemonName = null

      if (pokemonCol > -1 && pokemonCol < cells.length) {
        pokemonName = canonicalFromText(cells[pokemonCol]?.textContent)
      }

      if (!pokemonName) {
        for (let index = 0; index < cells.length; index += 1) {
          const candidate = canonicalFromText(cells[index]?.textContent)
          if (candidate) {
            pokemonName = candidate
            pokemonCol = index
            break
          }
        }
      }

      if (!pokemonName) {
        pokemonName = canonicalFromImage(row)
      }

      if (!pokemonName) return

      const key = normalizeKey(pokemonName)
      if (!key || seen.has(key)) return

      let bonusValue = 0
      if (bonusColFromHeader > -1 && bonusColFromHeader < cells.length) {
        bonusValue = parseBonusValue(cells[bonusColFromHeader]?.textContent)
      } else if (pokemonCol > -1 && pokemonCol + 1 < cells.length) {
        bonusValue = parseBonusValue(cells[pokemonCol + 1]?.textContent)
      }

      entries.push({ pokemonName, bonus: bonusValue })

      seen.add(key)
    })
  })

  return entries
}

function extractCatchEventLocation(description) {
  if (typeof document === 'undefined') return ''

  function cleanCandidate(value) {
    let text = String(value || '').replace(/\s+/g, ' ').trim()
    if (!text) return ''

    text = text.replace(/^[:\-\|\s]+/, '').trim()
    text = text.replace(/\(catching is allowed[^)]*\)/ig, '').trim()

    const sectionMarker = /\b(?:date|time|duration|scoring|pokemon accepted as valid entries|nature bonus|nature translation|rules and registration|participating staff)\b/i
    const markerIndex = text.search(sectionMarker)
    if (markerIndex > 0) {
      text = text.slice(0, markerIndex).trim()
    }

    if (text.length > 120) return ''
    if (/^(?:all\s+pok[eé]mon|evolved or unevolved|you must be the ot|in the event of a tie|any player with access|you must link your entry)\b/i.test(text)) {
      return ''
    }

    return text
  }

  function extractFromLabel(text) {
    const source = String(text || '').replace(/\r/g, '')
    if (!source) return ''

    const labeledMatch = source.match(/(?:^|\n)\s*(?:location|route)\s*:\s*([^\n]+)/i)
    if (!labeledMatch?.[1]) return ''

    return cleanCandidate(labeledMatch[1])
  }

  const tempDiv = document.createElement('div')
  tempDiv.innerHTML = String(description || '')

  const markerElements = Array.from(tempDiv.querySelectorAll('strong, b, span'))
  for (const marker of markerElements) {
    const markerText = normalizeKey(marker.textContent || '')
    if (markerText !== 'location' && markerText !== 'location:' && markerText !== 'route' && markerText !== 'route:') continue

    const block = marker.closest('p, div, li, td, th')
    const nextBlockText = cleanCandidate(block?.nextElementSibling?.textContent)
    if (nextBlockText) return nextBlockText

    const siblingText = cleanCandidate(marker.nextSibling?.textContent)
    if (siblingText) return siblingText

    const nextElementText = cleanCandidate(marker.nextElementSibling?.textContent)
    if (nextElementText) return nextElementText

    const parent = marker.parentElement
    if (parent) {
      const parentText = extractFromLabel(parent.textContent)
      if (parentText) return parentText
    }
  }

  const plainText = String(tempDiv.textContent || '').replace(/\r/g, '')
  const fromPlainText = extractFromLabel(plainText)
  if (fromPlainText) return fromPlainText

  return ''
}

function isBlacklistedCatchEventTitle(title) {
  const normalizedTitle = normalizeKey(String(title || '').replace(/\([^)]*\)/g, ' '))
  return CATCH_EVENT_TITLE_BLACKLIST.some((entry) => {
    const normalizedEntry = normalizeKey(entry)
    return normalizedTitle.includes(normalizedEntry)
  })
}

function formatPokemonDisplayName(value) {
  return String(value || '').replace(/(^|[\s-])([a-z])/g, (match, prefix, char) => `${prefix}${char.toUpperCase()}`)
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return '0.0%'
  return `${value.toFixed(1)}%`
}

function formatMoney(value) {
  if (!Number.isFinite(value)) return 'N/A'
  return Math.round(value).toLocaleString()
}

function formatTurns(value) {
  if (!Number.isFinite(value)) return '0'
  return value.toFixed(1)
}

function formatTurnSummary(value) {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function getTurnSetupLabel(methodLabel) {
  switch (methodLabel) {
    case '1% HP':
      return '1 HP'

    case '1% HP + Sleep':
      return '1 HP / Sleep'

    case '100% HP':
    case '100% HP (Turn 1)':
      return 'Full HP'

    case '100% HP + Sleep':
      return 'Full HP / Sleep'

    default:
      return ''
  }
}

function formatRecommendationTurns(turns, methodLabel) {
  const base = formatTurnSummary(turns)
  if (!Number.isFinite(turns) || turns <= 1) return base
  const setupLabel = getTurnSetupLabel(methodLabel)
  return setupLabel ? `${base} (${setupLabel})` : base
}

function formatExpectedTurns(turns) {
  return formatTurnSummary(turns)
}

function getPriorityLabel(priority) {
  switch (priority) {
    case PRIORITY_CHEAPEST:
      return 'Cheapest'
    case PRIORITY_FASTEST:
      return 'Fastest'
    case PRIORITY_HIGHEST:
      return 'Highest Catch Chance'
    default:
      return 'Best Overall'
  }
}

function getCanonicalPokemonName(value) {
  const normalized = normalizeKey(value)
  if (!normalized) return null
  return POKEMON_VALUES.find((pokemon) => normalizeKey(pokemon.name) === normalized)?.name || null
}

function getPokemonSearchTargets(value) {
  const normalizedTarget = normalizeKey(value)
  if (!normalizedTarget) return new Set()

  const targets = new Set([normalizedTarget])
  const evolutionGroups = Object.values(generationData || {})

  evolutionGroups.forEach((group) => {
    if (!Array.isArray(group)) return

    group.forEach((chain) => {
      if (!Array.isArray(chain)) return

      const normalizedChain = chain.map((name) => normalizeKey(name))
      const targetIndex = normalizedChain.indexOf(normalizedTarget)
      if (targetIndex === -1) return

      normalizedChain.slice(targetIndex).forEach((name) => {
        if (name) targets.add(name)
      })
    })
  })

  return targets
}

function getSafariCatchData(pokemonName) {
  return SAFARI_CATCH_DATA_BY_SLUG[normalizePokemonName(pokemonName)] || null
}

function buildSafariBallCandidate(ball, safariCatchData) {
  const chance = Number(safariCatchData?.bestOdds)
  const catchRate = Number(safariCatchData?.catchRate)
  if (!Number.isFinite(chance) || chance <= 0 || !Number.isFinite(catchRate)) {
    return createUnavailableCandidate(ball, 'Safari catch data is unavailable for this Pokemon.')
  }

  const strategyLabel = {
    balls: 'Balls only',
    ballsOnly: 'Balls only',
    bait: '1 bait then balls',
    oneBait: '1 bait then balls',
    mud: '1 mud then balls',
    oneMud: '1 mud then balls',
  }[String(safariCatchData?.bestStrategy || '')] || 'Safari strategy data loaded.'

  const expectedThrows = 100 / chance

  return {
    ballId: ball.id,
    ball: ball.name,
    available: true,
    availabilityNote: `${strategyLabel}. Best safari odds: ${formatPercent(chance)}.`,
    multiplier: 1,
    chance,
    expectedThrows,
    expectedCost: Number.POSITIVE_INFINITY,
    turns: expectedThrows,
    expectedTurnsToSuccess: expectedThrows,
    efficiency: chance,
    catchValue: catchRate,
    rawCatchValue: catchRate,
    hpMultiplier: 1,
    hpPercent: 100,
    statusMod: 1,
    methodLabel: strategyLabel,
    catchRate,
    price: null,
  }
}

function createApricornSelection(enabled) {
  return new Set(enabled)
}

const MIN_QUICK_BALL_CHANCE = Number(catchCalculatorConfig?.thresholds?.minQuickBallChance) || 90
const TIMER_TARGET_TURN = Number(catchCalculatorConfig?.assumptions?.timerTargetTurn) || 11
const METHOD_PROFILES = [
  { id: 'normal100', hpPercent: 100, statusMod: 1, turns: 0, label: '100% HP' },
  { id: 'normal1', hpPercent: 1, statusMod: 1, turns: 1, label: '1 HP' },
  { id: 'sleep100', hpPercent: 100, statusMod: 2, turns: 1, label: '100% HP + Sleep' },
  { id: 'sleep1', hpPercent: 1, statusMod: 2, turns: 2, label: '1 HP + Sleep' },
]

function toStarLabel(scoreOutOf100) {
  const stars = Math.max(1, Math.min(5, Math.round(scoreOutOf100 / 20)))
  return `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}`
}

function getSpeedStat(pokemon) {
  if (pokemon?.stats && !Array.isArray(pokemon.stats)) {
    return Number(pokemon.stats.speed) || 0
  }

  const stats = Array.isArray(pokemon?.stats) ? pokemon.stats : []
  const speed = stats.find((entry) => String(entry?.stat_name).toLowerCase() === 'speed')
  return Number(speed?.base_stat) || 0
}

function getWeightKg(pokemon) {
  const rawKg = Number(pokemon?.weightKg ?? pokemon?.weight_kg)
  if (Number.isFinite(rawKg) && rawKg > 0) {
    return rawKg
  }

  const rawWeight = Number(pokemon?.weight)
  if (Number.isFinite(rawWeight) && rawWeight > 0) {
    // PokeAPI-style weight is in hectograms; preserve decimal kg values if already provided.
    return Number.isInteger(rawWeight) ? (rawWeight / 10) : rawWeight
  }

  return 5
}

function getGenderRatios(pokemon) {
  const rawRate = Number(pokemon?.gender_rate ?? pokemon?.gender_ratio)
  if (!Number.isFinite(rawRate) || rawRate < 0 || rawRate === 255) {
    return { male: 0.5, female: 0.5, genderless: true }
  }

  const femaleRatio = rawRate <= 8
    ? (rawRate / 8)
    : (rawRate / 254)
  const female = Math.max(0, Math.min(1, femaleRatio))
  const male = 1 - female
  return { male, female, genderless: false }
}

function traverseEvolutionChain(node, visit) {
  if (!node || typeof node !== 'object') return
  visit(node)
  const evolvesTo = Array.isArray(node.evolves_to) ? node.evolves_to : []
  evolvesTo.forEach((next) => traverseEvolutionChain(next, visit))
}

function hasMoonStoneEvolution(pokemon) {
  const evolutions = Array.isArray(pokemon?.evolutions) ? pokemon.evolutions : []
  const foundInEvolutions = evolutions.some((evolution) => {
    if (normalizeKey(evolution?.type) !== 'item') return false
    const itemName = normalizeKey(evolution?.item_name)
    return itemName.includes('moon') || Number(evolution?.val) === 5081
  })
  if (foundInEvolutions) return true

  const chainRoot = pokemon?.evolution_chain?.chain
  let found = false

  traverseEvolutionChain(chainRoot, (node) => {
    const details = Array.isArray(node?.evolution_details) ? node.evolution_details : []
    details.forEach((detail) => {
      const itemName = detail?.item?.name
      if (String(itemName || '').toLowerCase() === 'moon-stone') {
        found = true
      }
    })
  })

  return found
}

function hasFriendshipEvolution(pokemon) {
  const evolutions = Array.isArray(pokemon?.evolutions) ? pokemon.evolutions : []
  const foundInEvolutions = evolutions.some((evolution) => {
    const type = normalizeKey(evolution?.type)
    return type.includes('happiness') || type.includes('friendship')
  })
  if (foundInEvolutions) return true

  const chainRoot = pokemon?.evolution_chain?.chain
  let found = false

  traverseEvolutionChain(chainRoot, (node) => {
    const details = Array.isArray(node?.evolution_details) ? node.evolution_details : []
    details.forEach((detail) => {
      if (Number(detail?.min_happiness) > 0) {
        found = true
      }
    })
  })

  return found
}

function isWaterMethod(encounterType) {
  const value = String(encounterType || '').toLowerCase()
  return value.includes('fish') || value.includes('rod') || value.includes('surf') || value.includes('water')
}

function isSafariRoute(routeName) {
  const normalizedRouteName = normalizeKey(routeName)
  return normalizedRouteName.includes('safari') || normalizedRouteName.includes('great marsh')
}

function getEncounterMethodFromType(encounterType) {
  const value = normalizeKey(encounterType)
  if (value.includes('rod') || value.includes('fishing') || value.includes('fish')) return METHOD_FISHING
  if (value === 'water' || value.includes('surf')) return METHOD_SURFING
  return METHOD_NORMAL
}

function isSpecialEncounterType(encounterType) {
  const value = normalizeKey(encounterType)
  return value.includes('shadow')
    || value.includes('dust cloud')
    || value.includes('fossil')
    || value.includes('honey tree')
}

function isBuildingRoute(routeName) {
  const key = normalizeKey(routeName)
  if (DUSK_BALL_INDOOR_LOCATIONS.has(key)) return true
  return DUSK_BALL_INDOOR_KEYWORDS.some((keyword) => key.includes(normalizeKey(keyword)))
}

function getVariationCategory(routeEntry) {
  const variation = normalizeKey(routeEntry?.variation)
  const category = normalizeKey(routeEntry?.encounterCategory)

  if (variation.includes('horde') || category.includes('horde')) return 'horde'
  if (variation.includes('fish') || variation.includes('rod') || category.includes('fish')) return 'fishing'
  if (variation.includes('lure') || category.includes('lure')) return 'lure'
  if (variation.includes('surf') || category.includes('water')) return 'water'
  return 'single'
}

function getRouteMatchKey(regionName, routeName) {
  return `${normalizeKey(regionName)}::${normalizeKey(routeName)}`
}

function findEncounterByRouteName(routeEncounterIndex, routeName, pokemonName) {
  const normalizedRouteName = normalizeKey(routeName)
  if (!normalizedRouteName || !routeEncounterIndex) return null

  for (const [key, pokemonMap] of routeEncounterIndex.entries()) {
    if (!String(key).endsWith(`::${normalizedRouteName}`)) continue
    const encounter = pokemonMap?.get(pokemonName)
    if (encounter) return encounter
  }

  return null
}

function isEggGroupExcludedRoute(routeEntry) {
  const routeText = normalizeKey(`${routeEntry?.region || ''} ${routeEntry?.routeName || ''} ${routeEntry?.displayName || ''}`)
  return EGG_GROUP_EXCLUDED_ROUTE_KEYWORDS.some((keyword) => routeText.includes(normalizeKey(keyword)))
}

function buildRouteEncounterIndex() {
  const routeIndex = new Map()

  Object.values(pokemonData).forEach((pokemon) => {
    const pokemonName = String(pokemon?.name || '')
    if (!pokemonName) return

    const encounters = Array.isArray(pokemon?.location_area_encounters) ? pokemon.location_area_encounters : []
    encounters.forEach((encounter) => {
      const regionName = titleCase(String(encounter?.region_name || ''))
      const routeName = getEncounterLocationName(encounter)
      if (!regionName || !routeName) return

      const key = getRouteMatchKey(regionName, routeName)
      if (!routeIndex.has(key)) {
        routeIndex.set(key, new Map())
      }

      const pokemonMap = routeIndex.get(key)
      const current = pokemonMap.get(pokemonName) || {
        pokemonName,
        levels: [],
        encounterTypes: new Set(),
        rarityTypes: new Set(),
        times: new Set(),
      }

      const minLevel = Number(encounter?.min_level)
      const maxLevel = Number(encounter?.max_level)
      if (Number.isFinite(minLevel)) current.levels.push(minLevel)
      if (Number.isFinite(maxLevel)) current.levels.push(maxLevel)

      current.encounterTypes.add(String(encounter?.type || ''))
      addEncounterRarityAndTimes(current, encounter)

      pokemonMap.set(pokemonName, current)
    })
  })

  return routeIndex
}

function buildAllRouteUniverse(encounterMethod) {
  const routeMap = new Map()

  POKEMON_VALUES.forEach((pokemon) => {
    const encounters = Array.isArray(pokemon?.location_area_encounters) ? pokemon.location_area_encounters : []
    encounters.forEach((encounter) => {
      const pokemonSlug = normalizePokemonName(pokemon.name)
      const encounterType = String(encounter?.type || '')
      const method = getEncounterMethodFromType(encounterType)
      if (encounterMethod && method !== encounterMethod) return
      if (isSpecialEncounterType(encounterType) && pokemonSlug !== 'feebas') return

      const region = titleCase(String(encounter?.region_name || '').trim())
      const routeName = getEncounterLocationName(encounter)
      if (!region || !routeName) return

      const key = `${region}::${routeName}`
      if (!routeMap.has(key)) {
        routeMap.set(key, {
          key,
          id: `all|${region}|${routeName}`,
          region,
          routeName,
          displayName: routeName,
          variation: 'All Encounters',
          encounterCategory: method,
          pokemonPercents: new Map(),
        })
      }

      const route = routeMap.get(key)
      const slug = pokemonSlug
      const prev = route.pokemonPercents.get(slug)
      const defaultPercent = 1
      route.pokemonPercents.set(slug, {
        percent: prev ? prev.percent : defaultPercent,
        label: prev ? prev.label : `${defaultPercent.toFixed(1)}%`,
      })
    })
  })

  return Array.from(routeMap.values()).sort((a, b) => {
    const regionCmp = a.region.localeCompare(b.region)
    if (regionCmp !== 0) return regionCmp
    return a.displayName.localeCompare(b.displayName)
  })
}

function estimateEncounterLevel(entry) {
  const levels = Array.isArray(entry?.levels) ? entry.levels.filter(Number.isFinite) : []
  if (!levels.length) return 30
  const total = levels.reduce((sum, value) => sum + value, 0)
  return Math.max(1, Math.round(total / levels.length))
}

function getEncounterContext(routeEntry, pokemonName, routeEncounterIndex, pokemon) {
  const key = getRouteMatchKey(routeEntry.region, routeEntry.routeName)
  const pokemonMap = routeEncounterIndex.get(key)

  const encounter = pokemonMap?.get(pokemonName)
    || findEncounterByRouteName(routeEncounterIndex, routeEntry.routeName, pokemonName)
    || POKEMON_ENCOUNTER_FALLBACK_BY_NAME[pokemonName]

  const variationCategory = getVariationCategory(routeEntry)

  const encounterTypes = Array.from(encounter?.encounterTypes || [])
  const rarityTypes = Array.from(encounter?.rarityTypes || [])
  const times = Array.from(encounter?.times || [])

  const types = Array.isArray(pokemon?.types)
    ? pokemon.types
    : (Array.isArray(pokemonData[pokemonName]?.types) ? pokemonData[pokemonName].types : [])

  return {
    level: estimateEncounterLevel(encounter),
    encounterTypes,
    rarityTypes,
    times,
    variationCategory,
    types,
  }
}

function getSpecificRouteLevel(routeEntry, pokemonName, routeEncounterIndex) {
  if (!routeEntry) return 30

  const normalizedPokemonName = normalizePokemonName(pokemonName)
  if (!normalizedPokemonName || !routeEntry.pokemonPercents.has(normalizedPokemonName)) {
    return 30
  }

  return getEncounterContext(routeEntry, pokemonName, routeEncounterIndex).level
}

function calculateCatchChance(catchRate, ballRate, hpPercent, statusModifier = 1) {
  const hpMultiplier = (300 - (2 * hpPercent)) / 300
  const value = Math.min(255, Math.floor(hpMultiplier * ballRate * catchRate * statusModifier))
  return (value / 255) * 100
}

function calculateCatchChanceDetails(catchRate, ballRate, hpPercent, statusModifier = 1) {
  const hpMultiplier = (300 - (2 * hpPercent)) / 300
  const rawValue = hpMultiplier * ballRate * catchRate * statusModifier
  const value = Math.min(255, Math.floor(rawValue))
  return {
    rawValue,
    value,
    chance: (value / 255) * 100,
    hpMultiplier,
  }
}

function getNestMultiplier(level) {
  if (level <= 16) return 4
  if (level >= 30) return 1.2
  return Math.max(1.2, 4 - ((level - 16) * 0.2))
}

function getRepeatMultiplier(streak) {
  return Math.min(4, 1 + (Math.max(0, streak) * 0.1))
}

function getTimerMultiplier(throwTurn) {
  const turn = Math.max(1, Number(throwTurn) || 1)
  return Math.min(4, 1 + (Math.max(0, turn - 1) * 0.3))
}

function getHeavyMultiplier(weightKg) {
  if (!Number.isFinite(weightKg)) return null
  if (weightKg >= 300) return 4
  if (weightKg >= 200) return 3
  if (weightKg >= 100) return 2
  return 1
}

function createUnavailableCandidate(ball, reason) {
  return {
    ballId: ball.id,
    ball: ball.name,
    available: false,
    availabilityNote: reason,
    multiplier: 1,
    chance: 0,
    catchValue: 0,
    rawCatchValue: 0,
    hpMultiplier: 0,
    statusMod: 0,
    catchRate: 0,
    expectedThrows: Number.POSITIVE_INFINITY,
    expectedCost: Number.POSITIVE_INFINITY,
    turns: 0,
    expectedTurnsToSuccess: Number.POSITIVE_INFINITY,
    efficiency: -Infinity,
    price: ball.price,
  }
}

function getGenderLabel(genderRatios) {
  if (genderRatios.genderless) return 'genderless'
  if (genderRatios.female === 1) return 'female-only'
  if (genderRatios.male === 1) return 'male-only'
  return 'mixed'
}

function getBestOverallCandidate(candidates) {
  if (!Array.isArray(candidates) || !candidates.length) return null

  const primaryPool = candidates.filter((candidate) => candidate.chance >= MIN_BEST_OVERALL_CHANCE)
  const fallbackPool = candidates.filter((candidate) => candidate.chance >= FALLBACK_BEST_OVERALL_CHANCE)
  const pool = primaryPool.length
    ? primaryPool
    : (fallbackPool.length ? fallbackPool : candidates)

  return [...pool].sort((a, b) => {
    if (b.efficiency !== a.efficiency) return b.efficiency - a.efficiency
    if (b.chance !== a.chance) return b.chance - a.chance
    return a.expectedCost - b.expectedCost
  })[0] || null
}

function isLureEncounterContext(encounterContext) {
  const rarityTypes = Array.isArray(encounterContext?.rarityTypes) ? encounterContext.rarityTypes : []
  const encounterTypes = Array.isArray(encounterContext?.encounterTypes) ? encounterContext.encounterTypes : []
  const hasLureRarity = rarityTypes.some((entry) => normalizeKey(entry) === 'lure')
  const hasLureType = encounterTypes.some((entry) => normalizeKey(entry).includes('lure'))
  return hasLureRarity || hasLureType
}

function getBallCandidate(ball, context) {
  const {
    types,
    level,
    isNight,
    isBuilding,
    isWater,
    speed,
    hasMoon,
    hasFriendship,
    weightKg,
    apricornEnabled,
    ironmanMode,
    timerTargetTurn,
    targetGenderLabel,
  } = context

  if (ball.apricorn && !apricornEnabled.has(ball.id)) {
    return createUnavailableCandidate(ball, 'This Apricorn Ball is disabled.')
  }

  const lowerTypes = types.map((type) => String(type).toLowerCase())
  const timerTurn = Math.max(1, Number(timerTargetTurn) || 11)

  let multiplier = 1
  let available = true
  let availabilityNote = 'Available'

  if (context.isSafari && ball.id !== 'safari-ball') {
    return createUnavailableCandidate(ball, 'Only Safari Balls are usable in Safari Zone and Great Marsh.')
  }

  if (context.isSafari && ball.id === 'safari-ball') {
    return buildSafariBallCandidate(ball, context.safariCatchData)
  }

  switch (ball.id) {
    case 'great-ball':
      multiplier = 1.5
      break
    case 'ultra-ball':
      multiplier = 2
      break
    case 'safari-ball':
      if (!context.isSafari) {
        available = false
        availabilityNote = 'Only usable in Safari Zones.'
      } else {
        multiplier = 2.5
      }
      break
    case 'net-ball':
      multiplier = lowerTypes.includes('water') || lowerTypes.includes('bug') ? 3.5 : 1
      availabilityNote = multiplier > 1 ? 'Type bonus active.' : 'No type bonus on this Pokemon.'
      break
    case 'nest-ball':
      multiplier = getNestMultiplier(level)
      availabilityNote = `Level-based bonus (${multiplier.toFixed(1)}x).`
      break
    case 'dive-ball':
      if (!isWater) {
        available = false
        availabilityNote = 'Only usable for fishing/surf encounters.'
      } else {
        multiplier = 3.5
      }
      break
    case 'repeat-ball':
      multiplier = getRepeatMultiplier(context.repeatStreak || 0)
      availabilityNote = context.repeatStreak > 0
        ? `Repeat streak bonus (${multiplier.toFixed(1)}x).`
        : 'No streak bonus on first catch.'
      break
    case 'timer-ball':
      multiplier = getTimerMultiplier(timerTurn)
      availabilityNote = `Turn-based bonus (${multiplier.toFixed(1)}x at throw turn ${timerTurn}).`
      break
    case 'quick-ball':
      multiplier = 5
      availabilityNote = 'Assumes opening throw with Turn 1 bonus active.'
      break
    case 'dusk-ball':
      if (!isNight && !isBuilding) {
        available = false
        availabilityNote = 'Requires in-game night, Force Night Time, or an indoor/cave encounter.'
      } else {
        multiplier = 2.5
        availabilityNote = isNight
          ? 'Night-time bonus active.'
          : 'Indoor/cave bonus active.'
      }
      break
    case 'luxury-ball':
      multiplier = hasFriendship ? 2 : 1
      availabilityNote = hasFriendship ? 'Friendship evolution bonus active.' : 'No friendship evolution bonus.'
      break
    case 'level-ball':
      multiplier = level === 30 ? 4 : 1
      availabilityNote = level === 30 ? 'Wild level matches level 30 catcher.' : 'No level match bonus.'
      break
    case 'lure-ball':
      if (!isWater) {
        available = false
        availabilityNote = 'Only boosted for fishing encounters.'
      } else {
        multiplier = 4
      }
      break
    case 'moon-ball':
      multiplier = hasMoon ? 3.5 : 1
      availabilityNote = hasMoon ? 'Moon-stone evolution line bonus active.' : 'No moon-stone evolution bonus.'
      break
    case 'friend-ball':
      multiplier = hasFriendship ? 2.5 : 1
      availabilityNote = hasFriendship ? 'Friendship evolution line bonus active.' : 'No friendship evolution bonus.'
      break
    case 'heavy-ball': {
      const heavyMultiplier = getHeavyMultiplier(weightKg)
      if (heavyMultiplier == null) {
        available = false
        availabilityNote = 'Weight data is unavailable for this Pokemon.'
      } else {
        multiplier = heavyMultiplier
        availabilityNote = `Weight bonus active (${multiplier.toFixed(1)}x).`
      }
      break
    }
    case 'fast-ball':
      multiplier = speed >= 100 ? 4 : 1
      availabilityNote = speed >= 100 ? 'Speed bonus active (100+ base speed).' : 'No speed bonus below 100 base speed.'
      break
    case 'love-ball':
      if (targetGenderLabel === 'genderless') {
        available = false
        availabilityNote = 'Love Ball does not work on genderless Pokemon.'
      } else if (targetGenderLabel === 'male-only' || targetGenderLabel === 'female-only') {
        available = false
        availabilityNote = 'Opposite-gender same-species setup is impossible for single-gender Pokemon.'
      } else {
        multiplier = 8
        availabilityNote = '8.0x active with same-species opposite-gender lead (high prep strategy).'
      }
      break
    default:
      multiplier = 1
  }

  if (!available) {
    return createUnavailableCandidate(ball, availabilityNote)
  }

  const quickTurnOneDetails = calculateCatchChanceDetails(context.catchRate, multiplier, 100, 1)
  if (ball.id === 'quick-ball' && quickTurnOneDetails.chance < MIN_QUICK_BALL_CHANCE) {
    return createUnavailableCandidate(ball, `Quick Ball requires at least ${MIN_QUICK_BALL_CHANCE}% catch chance (currently ${formatPercent(quickTurnOneDetails.chance)}).`)
  }

  const price = ball.price == null ? NaN : ball.price
  const effectivePrice = Number.isFinite(price) ? price : 500

  const profileScores = METHOD_PROFILES.map((profile) => {
    const profileMultiplier = (ball.id === 'quick-ball' && profile.id !== 'normal100') ? 1 : multiplier
    const details = calculateCatchChanceDetails(context.catchRate, profileMultiplier, profile.hpPercent, profile.statusMod)
    const chance = details.chance
    const expectedThrows = chance > 0 ? 100 / chance : Number.POSITIVE_INFINITY
    let turns = ball.id === 'timer-ball' ? timerTurn : profile.turns
    if (ball.id === 'love-ball') {
      turns += 2
    }
    const expectedTurnsToSuccess = Number.isFinite(expectedThrows) ? expectedThrows * turns : Number.POSITIVE_INFINITY
    const expectedCost = Number.isFinite(expectedThrows) ? expectedThrows * effectivePrice : Number.POSITIVE_INFINITY
    const costFactor = Math.max(1, effectivePrice / 200)
    const score = chance / (turns + costFactor)

    return {
      profile,
      details,
      chance,
      expectedThrows,
      expectedTurnsToSuccess,
      expectedCost,
      turns,
      score,
      statusMod: profile.statusMod,
      hpPercent: profile.hpPercent,
      multiplier: profileMultiplier,
    }
  })

  const bestProfile = profileScores.sort((a, b) => b.score - a.score)[0]
  const catchDetails = bestProfile.details
  const chance = bestProfile.chance
  const expectedThrows = bestProfile.expectedThrows
  const expectedCost = bestProfile.expectedCost
  const turns = bestProfile.turns
  const expectedTurnsToSuccess = bestProfile.expectedTurnsToSuccess

  let conveniencePenalty = ball.id === 'timer-ball' ? 0.55 : 0
  if (ball.id === 'love-ball') conveniencePenalty += 1.15
  const reliabilityWeight = Math.pow(Math.max(0, chance) / 100, 1.3)
  const lowChancePenalty = chance < 50 ? Math.pow(Math.max(0, chance) / 50, 2.2) : 1
  const denominator = Number.isFinite(expectedCost) && Number.isFinite(expectedTurnsToSuccess)
    ? expectedCost + (expectedTurnsToSuccess * (ironmanMode ? 90 : 140))
    : Number.POSITIVE_INFINITY
  const efficiency = Number.isFinite(expectedCost)
    ? ((reliabilityWeight * lowChancePenalty * 100000) / denominator) - conveniencePenalty
    : -Infinity

  return {
    ballId: ball.id,
    ball: ball.name,
    available,
    availabilityNote,
    multiplier,
    chance,
    expectedThrows,
    expectedCost,
    turns,
    expectedTurnsToSuccess,
    efficiency,
    catchValue: catchDetails.value,
    rawCatchValue: catchDetails.rawValue,
    hpMultiplier: catchDetails.hpMultiplier,
    hpPercent: bestProfile.hpPercent,
    statusMod: bestProfile.statusMod,
    methodLabel: bestProfile.profile.label,
    catchRate: context.catchRate,
    price: Number.isFinite(price) ? price : null,
  }
}

function pickBestLongTermRepeat(candidates) {
  const repeat = candidates.find((candidate) => candidate.ballId === 'repeat-ball')
  if (!repeat) return null

  return repeat
}

function getRepeatThreshold(context, baselineBestEfficiency) {
  for (let streak = 1; streak <= 30; streak += 1) {
    const repeatCandidate = getBallCandidate(
      BALLS.find((ball) => ball.id === 'repeat-ball'),
      { ...context, repeatStreak: streak }
    )
    if (!repeatCandidate || !repeatCandidate.available) continue
    if (repeatCandidate.efficiency >= baselineBestEfficiency) {
      return streak
    }
  }
  return null
}

function buildPokemonRecommendation(pokemonName, routeEntry, options, routeEncounterIndex, period) {
  const pokemon = pokemonData[pokemonName]
  if (!pokemon) return null

  const isSafari = options.forceSafari || isSafariRoute(routeEntry.routeName)
  const safariCatchData = isSafari ? getSafariCatchData(pokemonName) : null
  const catchRate = isSafari
    ? Number(safariCatchData?.catchRate)
    : (options.alphaMode ? 10 : getCatchRateByName(pokemonName))
  if (!Number.isFinite(catchRate)) return null
  
  const encounterContext = getEncounterContext(routeEntry, pokemonName, routeEncounterIndex)
  const isLureEncounter = isLureEncounterContext(encounterContext)
  const level = Number.isFinite(options.customLevel) ? options.customLevel : encounterContext.level
  const speed = getSpeedStat(pokemon)
  const weightKg = getWeightKg(pokemon)
  const hasMoon = hasMoonStoneEvolution(pokemon)
  const hasFriendship = hasFriendshipEvolution(pokemon)
  const genderRatios = getGenderRatios(pokemon)
  const isNight = Boolean(options.forceNight)
  const types = pokemon?.types || []
  const isGhost = types.some((type) => String(type).toLowerCase() === 'ghost')
  const isWater = encounterContext.variationCategory === 'fishing'
    || encounterContext.variationCategory === 'water'
    || encounterContext.encounterTypes.some((entry) => isWaterMethod(entry))
  const isBuilding = options.forceIndoor || isBuildingRoute(routeEntry.routeName)
  const finalIsWater = options.forceWater || isWater
  const calcContext = {
    catchRate,
    level,
    types,
    speed,
    weightKg,
    hasMoon,
    hasFriendship,
    isNight,
    isBuilding,
    isWater: finalIsWater,
    isSafari,
    safariCatchData,
    apricornEnabled: options.ironmanMode ? new Set() : options.apricornEnabled,
    repeatStreak: 0,
    ironmanMode: options.ironmanMode,
    timerTargetTurn: TIMER_TARGET_TURN,
    targetGenderLabel: getGenderLabel(genderRatios),
  }

  const candidates = BALLS.map((ball) => getBallCandidate(ball, calcContext))

  const baseAvailable = candidates.filter((candidate) => candidate.available)
  const shouldSuppressTimerBall = baseAvailable.some((candidate) => {
    if (candidate.ballId === 'timer-ball') return false
    return candidate.chance >= TIMER_BALL_MIN_BALL_PERCENT
  })

  const available = shouldSuppressTimerBall
    ? baseAvailable.filter((candidate) => candidate.ballId !== 'timer-ball')
    : baseAvailable
  if (!available.length) {
    return {
      pokemonName,
      routeName: routeEntry.displayName,
      level,
      encounterPercent: routeEntry.pokemonPercents.get(normalizePokemonName(pokemonName))?.percent || 0,
      types,
      isGhost,
      bestOverall: null,
      cheapest: null,
      fastest: null,
      highestCatch: null,
      selected: null,
      longTerm: null,
      repeatThreshold: null,
      analysis: candidates,
      avgCost: Number.POSITIVE_INFINITY,
      avgTurns: 0,
      avgChance: 0,
      explanation: 'No available balls with current filter settings.',
      genderRatios,
      eggGroups: pokemon.egg_groups || [],
      encounterTypes: encounterContext.encounterTypes,
      catchRate,
      isLureEncounter,
      scoreEncounterPercent: isLureEncounter ? LURE_ENCOUNTER_RATE_PERCENT : 0,
    }
  }

  const cheapestPool = available.filter((candidate) => candidate.chance >= MIN_CHEAPEST_CHANCE)
  const nonTimerCheapestPool = cheapestPool.filter((candidate) => candidate.ballId !== 'timer-ball')
  const timerCheapestPool = cheapestPool.filter((candidate) => candidate.ballId === 'timer-ball')
  const cheapest = [...(nonTimerCheapestPool.length ? nonTimerCheapestPool : timerCheapestPool)]
    .sort((a, b) => a.expectedCost - b.expectedCost)[0] || null
  const fastest = [...available].sort((a, b) => a.expectedTurnsToSuccess - b.expectedTurnsToSuccess || b.chance - a.chance)[0]
  const highestCatch = [...available].sort((a, b) => b.chance - a.chance || a.expectedCost - b.expectedCost)[0]

  const bestOverall = getBestOverallCandidate(available) || highestCatch

  let selected = bestOverall
  if (options.priority === PRIORITY_CHEAPEST && cheapest) selected = cheapest
  if (options.priority === PRIORITY_FASTEST) selected = fastest
  if (options.priority === PRIORITY_HIGHEST) selected = highestCatch

  const repeatBall = pickBestLongTermRepeat(available)
  const repeatThreshold = getRepeatThreshold(calcContext, bestOverall.efficiency)

  const explanation = selected === bestOverall
    ? `${selected.ball} is the best overall value for this setup.`
    : `${selected.ball} is selected because your priority is ${getPriorityLabel(options.priority)}.`

  return {
    pokemonName,
    routeName: routeEntry.displayName,
    level,
    encounterPercent: routeEntry.pokemonPercents.get(normalizePokemonName(pokemonName))?.percent || 0,
    bestOverall,
    cheapest,
    fastest,
    highestCatch,
    selected,
    longTerm: repeatBall,
    repeatThreshold,
    analysis: candidates.sort((a, b) => b.chance - a.chance || a.expectedCost - b.expectedCost),
    avgCost: selected.expectedCost,
    avgTurns: selected.expectedTurnsToSuccess,
    avgChance: selected.chance,
    explanation,
    genderRatios,
    eggGroups: pokemon.egg_groups || [],
    encounterTypes: encounterContext.encounterTypes,
    types,
    isGhost,
    catchRate,
    isLureEncounter,
    scoreEncounterPercent: isLureEncounter ? LURE_ENCOUNTER_RATE_PERCENT : 0,
    }
}

function routeScore(parts) {
  return getRouteScoreBreakdown(parts).baseScore
}

function getRouteScoreBreakdown(parts) {
  const avgChance = Number(parts?.avgChance) || 0
  const avgTurns = Number(parts?.avgTurns) || 0
  const avgCost = Number(parts?.avgCost) || 0
  const avgEncounterPercent = Number(parts?.avgEncounterPercent) || 0

  const chanceScore = Math.min(100, avgChance)
  const turnsScore = Math.max(0, 100 - (avgTurns - 1) * 22)
  const costScore = Math.max(0, 100 - (avgCost / 25))
  const encounterScore = Math.min(100, avgEncounterPercent * 2.5)
  const encounterIncluded = avgEncounterPercent > 0

  const costContribution = costScore * 0.34
  const chanceContribution = chanceScore * 0.28
  const turnsContribution = turnsScore * 0.2
  const encounterContribution = encounterIncluded ? encounterScore * 0.18 : 0
  const weightedSum = costContribution + chanceContribution + turnsContribution + encounterContribution
  const activeWeight = encounterIncluded ? 1 : 0.82
  const baseScore = activeWeight > 0 ? Math.min(100, weightedSum / activeWeight) : 0

  return {
    avgChance,
    avgTurns,
    avgCost,
    avgEncounterPercent,
    encounterIncluded,
    costScore,
    chanceScore,
    turnsScore,
    encounterScore,
    costContribution,
    chanceContribution,
    turnsContribution,
    encounterContribution,
    baseScore,
  }
}

function getGenderWeight(genderRatios, genderPriority) {
  if (genderPriority === GENDER_IGNORE || genderRatios.genderless) return 1
  if (genderPriority === GENDER_FEMALE) return 0.5 + genderRatios.female
  return 0.5 + genderRatios.male
}

function buildRouteRanking({
  routes,
  options,
  routeEncounterIndex,
  period,
  mode,
  pokemonTarget,
  eggGroupTarget,
}) {
  const pokemonTargets = getPokemonSearchTargets(pokemonTarget)
  const normalizedEggGroupTarget = normalizeKey(eggGroupTarget)

  const ranked = routes.map((routeEntry) => {
    if (mode === MODE_EGG && isEggGroupExcludedRoute(routeEntry)) {
      return {
        routeEntry,
        recommendations: [],
        score: -1,
        summary: null,
      }
    }

    const routePokemonNames = Array.from(routeEntry.pokemonPercents.keys())
      .map((key) => POKEMON_NAME_BY_SLUG[key])
      .filter(Boolean)

    const recommendations = routePokemonNames
      .map((pokemonName) => buildPokemonRecommendation(pokemonName, routeEntry, options, routeEncounterIndex, period))
      .filter(Boolean)
      .filter((result) => {
        if (mode === MODE_POKEMON) {
          return pokemonTargets.has(normalizeKey(result.pokemonName))
        }
        if (mode === MODE_EGG) {
          const encounterTypes = Array.isArray(result.encounterTypes) ? result.encounterTypes : []
          if (encounterTypes.some((entry) => normalizeKey(entry) === 'rocks')) {
            return false
          }
          return (result.eggGroups || []).some((group) => normalizeKey(group) === normalizedEggGroupTarget)
        }
        return true
      })

    if (!recommendations.length) {
      return {
        routeEntry,
        recommendations: [],
        score: -1,
        summary: null,
      }
    }

    const totalWeight = recommendations.reduce((sum, rec) => sum + Math.max(0.01, rec.encounterPercent), 0)
    const weighted = recommendations.reduce((acc, rec) => {
      const w = Math.max(0.01, rec.encounterPercent) / totalWeight
      const genderWeight = mode === MODE_EGG ? getGenderWeight(rec.genderRatios, options.genderPriority) : 1
      acc.avgCost += rec.avgCost * w
      acc.avgTurns += rec.avgTurns * w
      acc.avgChance += rec.avgChance * w
      acc.avgEncounterPercent += (Number(rec.scoreEncounterPercent) || 0) * w
      acc.genderWeight += genderWeight * w
      return acc
    }, {
      avgCost: 0,
      avgTurns: 0,
      avgChance: 0,
      avgEncounterPercent: 0,
      genderWeight: 1,
    })

    const scoreBreakdown = getRouteScoreBreakdown(weighted)
    let score = scoreBreakdown.baseScore
    let genderMultiplier = 1
    if (mode === MODE_EGG) {
      genderMultiplier = weighted.genderWeight
      score *= genderMultiplier
      score = Math.min(100, score)
    }

    return {
      routeEntry,
      recommendations,
      score,
      summary: weighted,
      scoreBreakdown: {
        ...scoreBreakdown,
        genderMultiplier,
        finalScore: score,
      },
    }
  })

  return ranked
    .filter((entry) => entry.recommendations.length > 0)
    .sort((a, b) => {
      if (mode === MODE_EGG) {
        const chanceGap = Math.abs((b.summary?.avgChance || 0) - (a.summary?.avgChance || 0))
        if (chanceGap <= SIMILAR_CATCH_GAP_PERCENT) {
          const recommendationGap = b.recommendations.length - a.recommendations.length
          if (recommendationGap !== 0) return recommendationGap
        }
      }

      if (b.score !== a.score) return b.score - a.score

      const avgChanceGap = (b.summary?.avgChance || 0) - (a.summary?.avgChance || 0)
      if (avgChanceGap !== 0) return avgChanceGap

      return b.recommendations.length - a.recommendations.length
    })
}

function buildSpecificPokemonSelection({
  routes,
  pokemonName,
  selectedRouteId,
  options,
  routeEncounterIndex,
  period,
  customLevel,
  alphaMode,
}) {
  const routePool = selectedRouteId
    ? routes.filter((route) => route.id === selectedRouteId)
    : routes.filter((route) => route.pokemonPercents.has(normalizePokemonName(pokemonName)))

  if (!routePool.length) return null

  const rankedRoutes = routePool
    .map((routeEntry) => {
      const syntheticRoute = {
        ...routeEntry,
        id: `custom-single-analysis-${routeEntry.id}`,
        pokemonPercents: new Map([[normalizePokemonName(pokemonName), { percent: 100 }]]),
      }

      const recommendation = buildPokemonRecommendation(pokemonName, syntheticRoute, {
        ...options,
        customLevel,
        alphaMode,
      }, routeEncounterIndex, period)

      if (!recommendation?.selected) return null

      return {
        routeEntry,
        result: recommendation,
        score: routeScore({
          avgCost: recommendation.avgCost,
          avgTurns: recommendation.avgTurns,
          avgChance: recommendation.avgChance,
          avgEncounterPercent: recommendation.scoreEncounterPercent || 0,
        }),
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || b.result.avgChance - a.result.avgChance)

  if (!rankedRoutes.length) return null

  return {
    ...rankedRoutes[0],
    routeWasAutoSelected: !selectedRouteId,
  }
}

function getDisplayPercentLabel(routeEntry, pokemonName) {
  const slug = normalizePokemonName(pokemonName)
  const info = routeEntry.pokemonPercents.get(slug)
  if (!info) return '0.0%'
  return formatPercent(info.percent)
}

function buildComparisonRows(result, priority) {
  return [
    { key: PRIORITY_OVERALL, label: 'Best Overall', value: result.bestOverall ? `${result.bestOverall.ball} (${formatPercent(result.bestOverall.chance)})` : 'N/A' },
    { key: PRIORITY_CHEAPEST, label: 'Cheapest', value: result.cheapest ? `${result.cheapest.ball} (${formatMoney(result.cheapest.expectedCost)})` : 'N/A' },
    { key: PRIORITY_FASTEST, label: 'Fastest', value: result.fastest ? `${result.fastest.ball} (${formatExpectedTurns(result.fastest.expectedTurnsToSuccess)})` : 'N/A' },
    { key: PRIORITY_HIGHEST, label: 'Highest Catch Chance', value: result.highestCatch ? `${result.highestCatch.ball} (${formatPercent(result.highestCatch.chance)})` : 'N/A' },
  ].filter((entry) => entry.key !== priority)
}

export default function CatchingCalculator() {
  const { t } = useTranslation()
  const { period } = useInGameClock()
  const { data: officialEventsData, isLoading: isOfficialEventsLoading } = useOfficialEvents()
  const [searchParams, setSearchParams] = useSearchParams()

  const [isInfoDropdownOpen, setIsInfoDropdownOpen] = useState(() => getInitialInfoDropdownOpen())
  const [mode, setMode] = useState(() => {
    const requestedMode = searchParams.get('tab')
    return VALID_MODES.has(requestedMode) ? requestedMode : MODE_ROUTE
  })
  const [selectedRoute, setSelectedRoute] = useState('')
  const [routeEncounterMethod, setRouteEncounterMethod] = useState(METHOD_NORMAL)
  const [routeSearch, setRouteSearch] = useState('')
  const [pokemonSearch, setPokemonSearch] = useState('')
  const [eggGroupSearch, setEggGroupSearch] = useState('')
  const [specificPokemonSearch, setSpecificPokemonSearch] = useState('')
  const [specificRouteSearch, setSpecificRouteSearch] = useState('')
  const [specificRouteId, setSpecificRouteId] = useState('')
  const [specificLevel, setSpecificLevel] = useState(30)
  const [specificAlpha, setSpecificAlpha] = useState(false)
  const [activeBreakdownKey, setActiveBreakdownKey] = useState('')
  const [showMoreCount, setShowMoreCount] = useState(1)
  const [enabledCatchEventLink, setEnabledCatchEventLink] = useState('')

  const [apricornEnabled, setApricornEnabled] = useState(() => new Set())
  const [ironmanMode, setIronmanMode] = useState(false)
  const [forceNight, setForceNight] = useState(false)
  const [forceDayTimeOverride, setForceDayTimeOverride] = useState(false)
  const [priority, setPriority] = useState(PRIORITY_OVERALL)
  const [genderPriority, setGenderPriority] = useState(GENDER_MALE)

  const effectiveForceNight = forceNight || (period === 'Night' && !forceDayTimeOverride)

  useEffect(() => {
    const requestedMode = searchParams.get('tab')
    setMode(VALID_MODES.has(requestedMode) ? requestedMode : MODE_ROUTE)
  }, [searchParams])

  const selectMode = (nextMode) => {
    setMode(nextMode)
    setShowMoreCount(1)
    setSearchParams((currentParams) => {
      const nextParams = new URLSearchParams(currentParams)
      nextParams.set('tab', nextMode)
      return nextParams
    })
  }

  const enableAllApricornBalls = () => setApricornEnabled(createApricornSelection(APRICORN_BALL_IDS))
  const disableAllApricornBalls = () => setApricornEnabled(createApricornSelection([]))

  useDocumentHead({
    title: 'Catching Calculator - Team Synergy',
    description: 'Plan catch strategies by route, Pokemon, or egg group, and compare catch rates for seasonal PokeMMO event swarms.',
    canonicalPath: '/catching-calculator/',
  })

  const handleInfoDropdownToggle = (event) => {
    const isOpen = event.currentTarget.open
    setIsInfoDropdownOpen(isOpen)

    if (typeof window === 'undefined') return
    if (isOpen) {
      window.localStorage.removeItem(INFO_DROPDOWN_CLOSED_KEY)
    } else {
      window.localStorage.setItem(INFO_DROPDOWN_CLOSED_KEY, 'true')
    }
  }

  function getInitialInfoDropdownOpen() {
    if (typeof window === 'undefined') return true
    return window.localStorage.getItem(INFO_DROPDOWN_CLOSED_KEY) !== 'true'
  }

  const routeEncounterIndex = useMemo(() => buildRouteEncounterIndex(), [])

  const allRoutes = useMemo(() => buildAllRouteUniverse(routeEncounterMethod), [routeEncounterMethod])
  const allSearchableRoutes = useMemo(() => buildAllRouteUniverse(), [])

  const officialCatchEvents = useMemo(() => {
    const now = new Date()
    const nowMs = Date.now()
    const rows = Array.isArray(officialEventsData) ? officialEventsData : []

    return rows
      .map((item, index) => {
        if (!CATCH_EVENT_REGEX.test(item?.description || '')) return null
        if (isBlacklistedCatchEventTitle(item?.title || '')) return null
        const eventDate = extractEventDate(item?.title, now)
        const utcTime = extractUtcTime(item?.description)

        return {
          id: item?.link || `${item?.title || 'event'}-${index}`,
          title: item?.title || 'Untitled Event',
          link: item?.link || '',
          location: extractCatchEventLocation(item?.description || ''),
          eventDate,
          utcTime,
          localStartLabel: formatEventLocalStart(eventDate, utcTime),
          validEntries: extractCatchEventValidEntries(item?.description || ''),
        }
      })
      .filter((event) => event && !isCatchEventEnded(event.eventDate, event.utcTime, nowMs))
      .sort((a, b) => {
        const aStamp = a.eventDate ? a.eventDate.getTime() : Number.MAX_SAFE_INTEGER
        const bStamp = b.eventDate ? b.eventDate.getTime() : Number.MAX_SAFE_INTEGER
        if (aStamp !== bStamp) return aStamp - bStamp
        return a.title.localeCompare(b.title)
      })
  }, [officialEventsData])

  const enabledOfficialCatchEvent = useMemo(
    () => officialCatchEvents.find((event) => event.id === enabledCatchEventLink) || null,
    [officialCatchEvents, enabledCatchEventLink]
  )

  const catchEventEntries = useMemo(() => {
    const validRows = Array.isArray(enabledOfficialCatchEvent?.validEntries)
      ? enabledOfficialCatchEvent.validEntries
      : []

    return validRows
      .map((entry, index) => ({
        id: `${normalizeKey(entry?.pokemonName || `entry-${index}`)}-${index}`,
        pokemonName: String(entry?.pokemonName || '').trim(),
        bonus: Number(entry?.bonus) || 0,
      }))
      .filter((entry) => entry.pokemonName)
  }, [enabledOfficialCatchEvent])

  const pokemonNames = useMemo(
    () => POKEMON_VALUES
      .map((pokemon) => formatPokemonDisplayName(pokemon.name))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b)),
    []
  )

  const eggGroups = useMemo(() => {
    const set = new Set()
    POKEMON_VALUES.forEach((pokemon) => {
      const groups = Array.isArray(pokemon.egg_groups) ? pokemon.egg_groups : []
      groups.forEach((group) => set.add(titleCase(group)))
    })

    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [])

  const options = useMemo(() => ({
    apricornEnabled,
    priority,
    genderPriority,
    ironmanMode,
    forceNight: effectiveForceNight,
  }), [
    apricornEnabled,
    priority,
    genderPriority,
    ironmanMode,
    effectiveForceNight,
  ])

  useEffect(() => {
    if (specificAlpha && priority !== PRIORITY_HIGHEST) {
      setPriority(PRIORITY_HIGHEST)
    }
  }, [specificAlpha, priority])

  useEffect(() => {
    if (period !== 'Night' && forceDayTimeOverride) {
      setForceDayTimeOverride(false)
    }
  }, [period, forceDayTimeOverride])

  useEffect(() => {
    if (!specificRouteId) return

    const selectedSpecificRoute = allSearchableRoutes.find((route) => route.id === specificRouteId)
      || allRoutes.find((route) => route.id === specificRouteId)
    const canonicalName = getCanonicalPokemonName(specificPokemonSearch)

    setSpecificLevel(getSpecificRouteLevel(selectedSpecificRoute, canonicalName, routeEncounterIndex))
  }, [specificRouteId, specificPokemonSearch, allRoutes, allSearchableRoutes, routeEncounterIndex])

  const customPokemonSelection = useMemo(() => {
    const canonicalName = getCanonicalPokemonName(specificPokemonSearch)
    if (!canonicalName) return null

    return buildSpecificPokemonSelection({
      routes: allSearchableRoutes,
      pokemonName: canonicalName,
      selectedRouteId: specificRouteId,
      options,
      routeEncounterIndex,
      period,
      customLevel: Math.max(1, Number(specificLevel) || 1),
      alphaMode: specificAlpha,
    })
  }, [specificPokemonSearch, specificRouteId, specificLevel, specificAlpha, allSearchableRoutes, options, routeEncounterIndex, period])

  const customPokemonResult = customPokemonSelection?.result || null
  const customPokemonRouteEntry = customPokemonSelection?.routeEntry || null

  const selectedRouteEntry = useMemo(
    () => allRoutes.find((route) => route.id === selectedRoute)
      || allSearchableRoutes.find((route) => route.id === selectedRoute)
      || null,
    [allRoutes, allSearchableRoutes, selectedRoute]
  )

  const routeOptions = useMemo(
    () => allSearchableRoutes
      .map((route) => ({
        id: route.id,
        region: route.region,
        label: `${route.region} - ${route.displayName}`,
        routeName: route.displayName,
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    [allSearchableRoutes]
  )

  const filteredRouteOptions = useMemo(() => {
    const query = normalizeKey(routeSearch)
    if (query.length < ROUTE_SUGGESTION_MIN_CHARS) return []
    return routeOptions
      .filter((option) => normalizeKey(option.label).includes(query))
      .slice(0, MAX_SUGGESTIONS)
  }, [routeOptions, routeSearch])

  const filteredSpecificRouteOptions = useMemo(() => {
    const query = normalizeKey(specificRouteSearch)
    if (query.length < ROUTE_SUGGESTION_MIN_CHARS) return []
    return routeOptions
      .filter((option) => normalizeKey(option.label).includes(query))
      .slice(0, MAX_SUGGESTIONS)
  }, [routeOptions, specificRouteSearch])

  const filteredPokemonOptions = useMemo(() => {
    const query = normalizeKey(pokemonSearch)
    if (query.length < POKEMON_SUGGESTION_MIN_CHARS) return []
    return pokemonNames
      .filter((name) => normalizeKey(name).includes(query))
      .slice(0, MAX_SUGGESTIONS)
  }, [pokemonNames, pokemonSearch])

  const filteredSpecificPokemonOptions = useMemo(() => {
    const query = normalizeKey(specificPokemonSearch)
    if (query.length < POKEMON_SUGGESTION_MIN_CHARS) return []
    return pokemonNames
      .filter((name) => normalizeKey(name).includes(query))
      .slice(0, MAX_SUGGESTIONS)
  }, [pokemonNames, specificPokemonSearch])

  const specificRouteEntry = useMemo(
    () => allRoutes.find((route) => route.id === specificRouteId)
      || allSearchableRoutes.find((route) => route.id === specificRouteId)
      || null,
    [allRoutes, allSearchableRoutes, specificRouteId]
  )

  useEffect(() => {
    if (!selectedRouteEntry) return
    const label = `${selectedRouteEntry.region} - ${selectedRouteEntry.displayName}`
    setRouteSearch(label)
  }, [selectedRouteEntry?.id])

  function findRouteOptionByValue(value, optionsList = routeOptions) {
    const query = normalizeKey(value)
    if (!query) return null

    return optionsList.find((option) => {
      const candidates = [
        option.label,
        option.routeName,
        option.region,
        `${option.region} - ${option.routeName}`,
        `${option.region} ${option.routeName}`,
        `${option.routeName} ${option.region}`,
      ]

      return candidates.some((candidate) => normalizeKey(candidate) === query)
    }) || null
  }

  function handleRoutePick(value) {
    setRouteSearch(value)
    const exact = findRouteOptionByValue(value)
    if (exact) {
      setSelectedRoute(exact.id)
    } else {
      setSelectedRoute('')
    }
  }

  function handleSpecificRoutePick(value) {
    setSpecificRouteSearch(value)
    const exact = findRouteOptionByValue(value)
    if (exact) {
      setSpecificRouteId(exact.id)
    } else {
      setSpecificRouteId('')
    }
  }

  function handleForceDuskToggle(nextChecked) {
    if (nextChecked) {
      setForceNight(true)
      setForceDayTimeOverride(false)
      return
    }

    setForceNight(false)
    setForceDayTimeOverride(period === 'Night')
  }

  const routeRecommendations = useMemo(() => {
    if (!selectedRouteEntry) return []

    const pokemonList = Array.from(selectedRouteEntry.pokemonPercents.keys())
      .map((slug) => POKEMON_NAME_BY_SLUG[slug])
      .filter(Boolean)
      .map((pokemonName) => buildPokemonRecommendation(pokemonName, selectedRouteEntry, options, routeEncounterIndex, period))
      .filter(Boolean)
      .sort((a, b) => b.encounterPercent - a.encounterPercent)

    return pokemonList
  }, [selectedRouteEntry, options, routeEncounterIndex, period])

  const rankedRoutes = useMemo(() => {
    if (mode === MODE_ROUTE || mode === MODE_SPECIFIC) return []
    if (mode === MODE_POKEMON && !pokemonSearch.trim()) return []
    if (mode === MODE_EGG && !eggGroupSearch.trim()) return []

    const ranked = buildRouteRanking({
      routes: allRoutes,
      options,
      routeEncounterIndex,
      period,
      mode,
      pokemonTarget: pokemonSearch,
      eggGroupTarget: eggGroupSearch,
    })

    return ranked
  }, [mode, pokemonSearch, eggGroupSearch, allRoutes, options, routeEncounterIndex, period])

  const catchEventRecommendations = useMemo(() => {
    if (!catchEventEntries.length) return []

    return catchEventEntries.map((entry) => {
      const canonicalName = getCanonicalPokemonName(entry.pokemonName)
      if (!canonicalName) {
        return {
          ...entry,
          canonicalName: null,
          result: null,
        }
      }

      const syntheticRoute = {
        id: `event-entry-${normalizePokemonName(canonicalName)}`,
        region: 'Catch Event',
        routeName: enabledOfficialCatchEvent?.location || enabledOfficialCatchEvent?.title || 'Event Location',
        displayName: enabledOfficialCatchEvent?.location || enabledOfficialCatchEvent?.title || 'Catch Event',
        variation: 'Event Entry',
        encounterCategory: METHOD_NORMAL,
        pokemonPercents: new Map([[normalizePokemonName(canonicalName), { percent: 100, label: '100.0%' }]]),
      }

      const result = buildPokemonRecommendation(canonicalName, syntheticRoute, options, routeEncounterIndex, period)

      return {
        ...entry,
        canonicalName,
        result,
      }
    })
  }, [catchEventEntries, enabledOfficialCatchEvent, options, routeEncounterIndex, period])

  const visibleRankedRoutes = rankedRoutes.slice(0, showMoreCount)
  const activeRouteBreakdown = useMemo(() => {
    if (!activeBreakdownKey) return null
    return routeRecommendations.find((entry) => `${selectedRouteEntry?.id || ''}|${entry.pokemonName}` === activeBreakdownKey) || null
  }, [activeBreakdownKey, routeRecommendations, selectedRouteEntry?.id])
  const activeRankedRouteBreakdown = useMemo(() => {
    if (!activeBreakdownKey) return null

    for (const entry of rankedRoutes) {
      const match = entry.recommendations.find((result) => `${entry.routeEntry.id}|${result.pokemonName}` === activeBreakdownKey)
      if (match) {
        return {
          ...match,
          routeEntry: entry.routeEntry,
        }
      }
    }

    return null
  }, [activeBreakdownKey, rankedRoutes])
  const selectedPriorityLabel = getPriorityLabel(priority)

  return (
    <div className={styles.page}>
      <h1 className="page-title">{t('catchingCalculator.title')}</h1>

      {mode !== MODE_EVENT_SWARMS && (
        <details className={styles.infoDropdown} open={isInfoDropdownOpen} onToggle={handleInfoDropdownToggle}>
          <summary>{t('catchingCalculator.workInProgress')}</summary>
          <p>
              {t('catchingCalculator.workInProgressNotice')}
          </p>
          <p>
              {t('catchingCalculator.useWithCaution')}
          </p>
        </details>
      )}

      <section className={styles.controlsCard}>
        <div className={styles.modeTabs} role="tablist" aria-label={t('common.search')}>
          <button
            type="button"
            className={`${styles.modeTab} ${mode === MODE_ROUTE ? styles.modeTabActive : ''}`}
            onClick={() => selectMode(MODE_ROUTE)}
          >
            {t('catchingCalculator.routeSearch')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${mode === MODE_POKEMON ? styles.modeTabActive : ''}`}
            onClick={() => selectMode(MODE_POKEMON)}
          >
            {t('catchingCalculator.pokemonSearch')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${mode === MODE_EGG ? styles.modeTabActive : ''}`}
            onClick={() => selectMode(MODE_EGG)}
          >
            {t('catchingCalculator.eggGroupSearch')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${mode === MODE_SPECIFIC ? styles.modeTabActive : ''}`}
            onClick={() => selectMode(MODE_SPECIFIC)}
          >
            {t('catchingCalculator.specificPokemonSearch')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${mode === MODE_CATCH_EVENTS ? styles.modeTabActive : ''}`}
            onClick={() => selectMode(MODE_CATCH_EVENTS)}
          >
            {t('catchingCalculator.catchEvents')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${mode === MODE_EVENT_SWARMS ? styles.modeTabActive : ''}`}
            onClick={() => selectMode(MODE_EVENT_SWARMS)}
          >
            {t('catchingCalculator.eventSwarms')}
          </button>
        </div>

        {mode !== MODE_EVENT_SWARMS && (
          <>
        <div className={styles.controlGrid}>
          {mode === MODE_ROUTE && (
            <label className={styles.controlField}>
              <span>{t('catchingCalculator.route')}</span>
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={routeSearch}
                onChange={(event) => handleRoutePick(event.target.value)}
                placeholder={t('catchingCalculator.searchRoute')}
              />
              {routeSearch.trim() && filteredRouteOptions.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, maxHeight: 180, overflowY: 'auto', border: '1px solid #4a5568', borderRadius: 8, background: '#111827', padding: 4 }}>
                  {filteredRouteOptions.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      onMouseDown={(event) => {
                        event.preventDefault()
                        setRouteSearch(route.label)
                        setSelectedRoute(route.id)
                      }}
                      style={{
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        color: '#e5e7eb',
                        padding: '8px 10px',
                        borderRadius: 6,
                        cursor: 'pointer',
                      }}
                    >
                      {route.label}
                    </button>
                  ))}
                </div>
              )}
            </label>
          )}

          {mode === MODE_ROUTE && (
            <label className={styles.controlField}>
              <span>{t('catchingCalculator.encounterMethod')}</span>
              <select value={routeEncounterMethod} onChange={(event) => setRouteEncounterMethod(event.target.value)}>
                <option value={METHOD_NORMAL}>{t('catchingCalculator.normalEncounters')}</option>
                <option value={METHOD_FISHING}>{t('catchingCalculator.fishing')}</option>
                <option value={METHOD_SURFING}>{t('catchingCalculator.surfing')}</option>
              </select>
            </label>
          )}

          {mode === MODE_POKEMON && (
            <label className={styles.controlField}>
              <span>{t('common.pokemon')}</span>
              <input
                type="text"
                list="catch-calc-pokemon-list-main"
                value={pokemonSearch}
                onChange={(event) => {
                  setPokemonSearch(event.target.value)
                  setShowMoreCount(1)
                }}
                placeholder={t('catchingCalculator.searchPokemon')}
              />
              <datalist id="catch-calc-pokemon-list-main">
                {filteredPokemonOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>
          )}

          {mode === MODE_EGG && (
            <label className={styles.controlField}>
              <span>{t('pokedex.eggGroups')}</span>
              <select
                value={eggGroupSearch}
                onChange={(event) => {
                  setEggGroupSearch(event.target.value)
                  setShowMoreCount(1)
                }}
              >
                <option value="">{t('catchingCalculator.selectEggGroup')}</option>
                {eggGroups.map((group) => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </label>
          )}

          {mode === MODE_SPECIFIC && (
            <>
              <label className={styles.controlField}>
                <span>{t('common.pokemon')}</span>
                <input
                  type="text"
                  list="catch-calc-pokemon-list-specific"
                  value={specificPokemonSearch}
                  onChange={(event) => setSpecificPokemonSearch(event.target.value)}
                  placeholder={t('catchingCalculator.typeExactPokemonName')}
                />
                <datalist id="catch-calc-pokemon-list-specific">
                  {filteredSpecificPokemonOptions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>

              <label className={styles.controlField}>
                <span>{t('catchingCalculator.routeLocation')}</span>
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={specificRouteSearch}
                  onChange={(event) => handleSpecificRoutePick(event.target.value)}
                  placeholder={t('catchingCalculator.optionalRoute')}
                />
                {specificRouteSearch.trim() && filteredSpecificRouteOptions.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, maxHeight: 180, overflowY: 'auto', border: '1px solid #4a5568', borderRadius: 8, background: '#111827', padding: 4 }}>
                    {filteredSpecificRouteOptions.map((route) => (
                      <button
                        key={`specific-${route.id}`}
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault()
                          setSpecificRouteSearch(route.label)
                          setSpecificRouteId(route.id)
                        }}
                        style={{
                          textAlign: 'left',
                          background: 'transparent',
                          border: 'none',
                          color: '#e5e7eb',
                          padding: '8px 10px',
                          borderRadius: 6,
                          cursor: 'pointer',
                        }}
                      >
                        {route.label}
                      </button>
                    ))}
                  </div>
                )}
              </label>

              <label className={styles.controlField}>
                <span>{t('catchingCalculator.pokemonLevel')}</span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={specificLevel}
                  onChange={(event) => setSpecificLevel(Number(event.target.value) || 1)}
                />
              </label>

              <label className={styles.controlField}>
                <span>{t('catchingCalculator.variant')}</span>
                <select value={specificAlpha ? 'alpha' : 'normal'} onChange={(event) => setSpecificAlpha(event.target.value === 'alpha')}>
                  <option value="normal">{t('catchingCalculator.normal')}</option>
                  <option value="alpha">{t('catchingCalculator.alpha')}</option>
                </select>
              </label>
            </>
          )}

          {mode === MODE_EGG && (
            <label className={styles.controlField}>
              <span>{t('catchingCalculator.genderPriority')}</span>
              <select
                value={genderPriority}
                onChange={(event) => {
                  setGenderPriority(event.target.value)
                  setShowMoreCount(1)
                }}
              >
                <option value={GENDER_MALE}>{t('catchingCalculator.malePriority')}</option>
                <option value={GENDER_FEMALE}>{t('catchingCalculator.femalePriority')}</option>
                <option value={GENDER_IGNORE}>{t('catchingCalculator.ignoreGender')}</option>
              </select>
            </label>
          )}

          <label className={styles.controlField}>
            <span>{t('catchingCalculator.recommendationPriority')}</span>
            <select value={priority} onChange={(event) => setPriority(event.target.value)}>
              <option value={PRIORITY_OVERALL}>{t('catchingCalculator.bestOverall')}</option>
              <option value={PRIORITY_CHEAPEST}>{t('catchingCalculator.cheapest')}</option>
              <option value={PRIORITY_FASTEST}>{t('catchingCalculator.fastest')}</option>
              <option value={PRIORITY_HIGHEST}>{t('catchingCalculator.highestCatchChance')}</option>
            </select>
          </label>
        </div>

        {mode === MODE_SPECIFIC && (
          <p className={styles.controlGridNote}>
            Leave Route Location blank to auto-pick the best route for this Pokémon.
          </p>
        )}

        {mode === MODE_ROUTE && (
          <p className={styles.controlGridNote}>
            Select one of the suggested routes to load calculations.
          </p>
        )}

        <div className={styles.toggleGrid}>
          <label><input type="checkbox" checked={ironmanMode} onChange={(e) => setIronmanMode(e.target.checked)} /> {t('catchingCalculator.ironmanMode')}</label>
          <label><input type="checkbox" checked={effectiveForceNight} onChange={(e) => handleForceDuskToggle(e.target.checked)} /> {t('catchingCalculator.forceDuskBall')}</label>
          <details className={styles.apricornDropdown}>
            <summary className={styles.apricornDropdownSummary}>
              {t('catchingCalculator.apricornBalls')}
              <span className={styles.apricornDropdownCount}>
                {apricornEnabled.size}/{APRICORN_BALL_IDS.length} {t('common.enabled')}
              </span>
            </summary>
            <div className={styles.apricornDropdownPanel}>
              <div className={styles.apricornDropdownHeader}>
                <p className={styles.apricornDropdownHint}>
                  Choose which Apricorn Balls can be considered by the calculator.
                </p>
                <div className={styles.apricornButtonRow}>
                  <button type="button" onClick={enableAllApricornBalls} disabled={ironmanMode} className={styles.apricornActionButton}>
                    {t('catchingCalculator.enableAll')}
                  </button>
                  <button type="button" onClick={disableAllApricornBalls} disabled={ironmanMode} className={styles.apricornActionButton}>
                    {t('catchingCalculator.disableAll')}
                  </button>
                </div>
              </div>
              <div className={styles.apricornBallList}>
                {APRICORN_BALL_IDS.map((ballId) => {
                  const ballMeta = BALLS.find((ball) => ball.id === ballId)
                  const checked = apricornEnabled.has(ballId)
                  return (
                    <label key={ballId} className={styles.apricornBallItem}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={ironmanMode}
                        onChange={(e) => {
                          const next = new Set(apricornEnabled)
                          if (e.target.checked) next.add(ballId)
                          else next.delete(ballId)
                          setApricornEnabled(next)
                        }}
                      />
                      <span>Enable {ballMeta?.name}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          </details>
        </div>

        <p className={styles.helperText}>
          {t('catchingCalculator.currentInGamePeriod')} <strong>{period}</strong>. Quick Ball is only considered at 90%+ turn-1 chance, Timer Balls are the last resort. At night, Force Dusk Ball auto-enables; unchecking it treats the calculator as daytime.
        </p>
          </>
        )}
      </section>

      {mode === MODE_EVENT_SWARMS && <EventSwarmsTab />}

      {mode === MODE_ROUTE && selectedRouteEntry && (
        <section className={styles.resultsSection}>
          <h2>{selectedRouteEntry.region} - {selectedRouteEntry.displayName}</h2>
          <p className={styles.routeMeta}>Recommendations are weighted for expected cost per successful catch, expected time-to-success, and catch chance.</p>

          {activeRouteBreakdown && (
            <article className={styles.breakdownOverlay}>
              <div className={styles.breakdownOverlayHeader}>
                <h3>{formatPokemonDisplayName(activeRouteBreakdown.pokemonName)} Ball Breakdown</h3>
                <button type="button" className={styles.closeBreakdownButton} onClick={() => setActiveBreakdownKey('')}>Close</button>
              </div>
              <p className={styles.routeMeta}>
                Catch Formula: chance% = (min(255, floor(((300 - 2 x HP%) / 300) x BallMultiplier x CatchRate x StatusMod)) / 255) x 100
              </p>
              <p className={styles.routeMeta}>
                Each ball is scored across 4 setups (100% HP, 1% HP, 100% HP + sleep, 1% HP + sleep). The best setup per ball is used for recommendations. {formatPokemonDisplayName(activeRouteBreakdown.pokemonName)} catch rate = {activeRouteBreakdown.catchRate}.
              </p>

              <div className={styles.largeTableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Ball</th>
                      <th>Modifier</th>
                      <th>Catch Value</th>
                      <th>Catch %</th>
                      <th>HP%</th>
                      <th>Status</th>
                      <th>Expected Throws</th>
                      <th>Expected Turns</th>
                      <th>Price</th>
                      <th>Expected Cost</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRouteBreakdown.analysis.map((entry) => (
                      <tr key={`overlay-${activeRouteBreakdown.pokemonName}-${entry.ballId}`} className={!entry.available ? styles.unavailableRow : ''}>
                        <td>{entry.ball}</td>
                        <td>{entry.multiplier.toFixed(1)}x</td>
                        <td>{entry.catchValue}</td>
                        <td>{formatPercent(entry.chance)}</td>
                        <td>{entry.hpPercent}</td>
                        <td>{entry.statusMod.toFixed(1)}x</td>
                        <td>{formatTurns(entry.expectedThrows)}</td>
                        <td>{formatTurns(entry.expectedTurnsToSuccess)}</td>
                        <td>{entry.price == null ? 'N/A' : formatMoney(entry.price)}</td>
                        <td>{formatMoney(entry.expectedCost)}</td>
                        <td>{entry.available ? entry.availabilityNote : `Not viable - ${entry.availabilityNote}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          <div className={styles.pokemonGrid}>
            {routeRecommendations.map((result) => (
              <article key={`${selectedRouteEntry.id}-${result.pokemonName}`} className={styles.pokemonCard}>
                <Link to={`/pokemon/${normalizePokemonName(result.pokemonName)}/`} className={styles.pokemonHeader}>
                  <img
                    src={getLocalPokemonGif(result.pokemonName)}
                    alt={formatPokemonDisplayName(result.pokemonName)}
                    onError={onGifError(result.pokemonName, false)}
                    loading="lazy"
                  />
                  <div>
                    <h3>{formatPokemonDisplayName(result.pokemonName)}</h3>
                    <p>Estimated level: {result.level}</p>
                    <p>Catch rate: {result.catchRate}</p>
                  </div>
                </Link>

                {result.selected ? (
                  <>
                    <section className={styles.featuredRecommendation}>
                      <div className={styles.featuredRecommendationHeader}>
                    <strong className={styles.featuredRecommendationTitle}>
                    <span className={styles.featuredRecommendationPriority}>
                      {selectedPriorityLabel}:
                    </span>
                    <span className={styles.featuredRecommendationMethod}>
                      {result.selected.methodLabel}
                    </span>
                  </strong>
                       <strong className={styles.featuredRecommendationChoice}>
                          <div>{result.selected.ball}</div>
                          <span>{formatPercent(result.selected.chance)}</span>
                        </strong>
                      </div>
                      {result.isGhost && (
                        <div className={styles.soakNote}>
                          ⚠️ Requires <strong>Soak</strong> before using <strong>False Swipe</strong>.
                        </div>
                      )}
                      <div className={styles.featuredRecommendationStats}>
                        <div>
                          <span>Expected Cost</span>
                          <strong>{formatMoney(result.selected.expectedCost)}</strong>
                        </div>
                        <div>
                          <span>Expected Turns</span>
                          <strong>{formatExpectedTurns(result.selected.expectedTurnsToSuccess)}</strong>
                        </div>
                      </div>
                    </section>
                    {buildComparisonRows(result, priority).map((entry) => (
                      <div key={`${result.pokemonName}-${entry.key}`} className={styles.recommendationLine}>
                        <span>{entry.label}</span>
                        <strong>{entry.value}</strong>
                      </div>
                    ))}
                    <p className={styles.explanation}>{result.explanation}</p>
                    {result.longTerm && (
                      <p className={styles.longTerm}>
                        Long-term option: {result.longTerm.ball}
                        {result.repeatThreshold ? ` (becomes top value after ${result.repeatThreshold} same-species catches).` : '.'}
                      </p>
                    )}
                    <button
                      type="button"
                      className={styles.showBreakdownButton}
                      onClick={() => setActiveBreakdownKey(`${selectedRouteEntry.id}|${result.pokemonName}`)}
                    >
                      Open Full Ball Breakdown
                    </button>
                  </>
                ) : (
                  <p className={styles.explanation}>No strategy could be evaluated with the current filters.</p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {mode === MODE_ROUTE && !selectedRouteEntry && (
        <section className={styles.resultsSection}>
          <h2>Route Search</h2>
          <p className={styles.routeMeta}>Type a route and click a suggested entry to view recommendations. Current method: {routeEncounterMethod}.</p>
        </section>
      )}

      {(mode === MODE_POKEMON || mode === MODE_EGG) && (
        <section className={styles.resultsSection}>
          <h2>{mode === MODE_POKEMON ? 'Best Routes' : 'Egg Group Route Rankings'}</h2>

          {activeRankedRouteBreakdown && (
            <article className={styles.breakdownOverlay}>
              <div className={styles.breakdownOverlayHeader}>
                <h3>{formatPokemonDisplayName(activeRankedRouteBreakdown.pokemonName)} Ball Breakdown</h3>
                <button type="button" className={styles.closeBreakdownButton} onClick={() => setActiveBreakdownKey('')}>Close</button>
              </div>
              <p className={styles.routeMeta}>
                Route: {activeRankedRouteBreakdown.routeEntry.region} - {activeRankedRouteBreakdown.routeEntry.displayName}
              </p>
              <p className={styles.routeMeta}>
                Catch Formula: chance% = (min(255, floor(((300 - 2 x HP%) / 300) x BallMultiplier x CatchRate x StatusMod)) / 255) x 100
              </p>
              <p className={styles.routeMeta}>
                Each ball is scored across 4 setups (100% HP, 1% HP, 100% HP + sleep, 1% HP + sleep). The best setup per ball is used for recommendations. {formatPokemonDisplayName(activeRankedRouteBreakdown.pokemonName)} catch rate = {activeRankedRouteBreakdown.catchRate}.
              </p>

              <div className={styles.largeTableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Ball</th>
                      <th>Modifier</th>
                      <th>Catch Value</th>
                      <th>Catch %</th>
                      <th>HP%</th>
                      <th>Status</th>
                      <th>Expected Throws</th>
                      <th>Expected Turns</th>
                      <th>Price</th>
                      <th>Expected Cost</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRankedRouteBreakdown.analysis.map((entry) => (
                      <tr key={`overlay-${activeRankedRouteBreakdown.routeEntry.id}-${activeRankedRouteBreakdown.pokemonName}-${entry.ballId}`} className={!entry.available ? styles.unavailableRow : ''}>
                        <td>{entry.ball}</td>
                        <td>{entry.multiplier.toFixed(1)}x</td>
                        <td>{entry.catchValue}</td>
                        <td>{formatPercent(entry.chance)}</td>
                        <td>{entry.hpPercent}</td>
                        <td>{entry.statusMod.toFixed(1)}x</td>
                        <td>{formatTurns(entry.expectedThrows)}</td>
                        <td>{formatTurns(entry.expectedTurnsToSuccess)}</td>
                        <td>{entry.price == null ? 'N/A' : formatMoney(entry.price)}</td>
                        <td>{formatMoney(entry.expectedCost)}</td>
                        <td>{entry.available ? entry.availabilityNote : `Not viable - ${entry.availabilityNote}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          {rankedRoutes.length === 0 ? (
            <p className={styles.routeMeta}>No routes found for the current search.</p>
          ) : (
            <div className={styles.routeRankList}>
              {visibleRankedRoutes.map((entry, index) => {
                const topRec = entry.recommendations[0]
                const starLabel = toStarLabel(entry.score)
                const breakdown = entry.scoreBreakdown || getRouteScoreBreakdown(entry.summary)
                return (
                  <article key={entry.routeEntry.id} className={styles.routeRankCard}>
                    <div className={styles.routeRankHeader}>
                      <h3>{index + 1}. {entry.routeEntry.region} - {entry.routeEntry.displayName}</h3>
                      <div className={styles.routeScoreTooltip}>
                        <span className={styles.routeRankStars} tabIndex={0} aria-label={`Route rating ${starLabel}. Hover for score details.`}>
                          {starLabel}
                        </span>
                        <div className={styles.routeScoreTooltipPanel} role="tooltip">
                          <p><strong>Route rating:</strong> {entry.score.toFixed(1)}/100 ({starLabel})</p>
                          <p>
                            <strong>Formula:</strong>{' '}
                            {breakdown.encounterIncluded
                              ? '34% cost + 28% catch + 20% turns + 18% encounter (Lure = fixed 4%).'
                              : 'Cost, catch, and turns only (encounter excluded for non-Lure).'}
                          </p>
                          <p>Cost: {breakdown.costScore.toFixed(1)} × 34% = {breakdown.costContribution.toFixed(1)}</p>
                          <p>Catch: {breakdown.chanceScore.toFixed(1)} × 28% = {breakdown.chanceContribution.toFixed(1)}</p>
                          <p>Turns: {breakdown.turnsScore.toFixed(1)} × 20% = {breakdown.turnsContribution.toFixed(1)}</p>
                          {breakdown.encounterIncluded && (
                            <p>Encounter (Lure fixed 4%): {breakdown.encounterScore.toFixed(1)} × 18% = {breakdown.encounterContribution.toFixed(1)}</p>
                          )}
                          {breakdown.genderMultiplier > 1 && (
                            <p>Egg-group gender bonus: ×{breakdown.genderMultiplier.toFixed(2)} applied to base score.</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className={styles.routeSummaryGrid}>
                      <p>Efficiency: <strong>{entry.score.toFixed(1)}/100</strong></p>
                      <p>Expected Cost: <strong>{formatMoney(entry.summary?.avgCost || 0)}</strong></p>
                      <p>Average Turns: <strong>{formatTurns(entry.summary?.avgTurns || 0)}</strong></p>
                      <p>Average Catch: <strong>{formatPercent(entry.summary?.avgChance || 0)}</strong></p>
                    </div>

                    {topRec?.selected && (
                      <p className={styles.routeMeta}>
                        Top strategy sample: {formatPokemonDisplayName(topRec.pokemonName)} with {topRec.selected.ball} ({formatPercent(topRec.selected.chance)}).
                      </p>
                    )}

                    <details className={styles.breakdown}>
                      <summary>Show analyzed Pokemon on this route</summary>
                      <ul className={styles.inlineList}>
                        {entry.recommendations.map((result) => (
                          <li key={`${entry.routeEntry.id}-${result.pokemonName}`}>
                            {formatPokemonDisplayName(result.pokemonName)}: {result.selected?.ball || 'No recommendation'} - {formatMoney(result.selected?.expectedCost || 0)} - {formatExpectedTurns(result.selected?.expectedTurnsToSuccess || 0)}
                            {result.analysis?.length > 0 && (
                              <button
                                type="button"
                                className={styles.showBreakdownButton}
                                onClick={() => setActiveBreakdownKey(`${entry.routeEntry.id}|${result.pokemonName}`)}
                              >
                                Open Full Ball Breakdown
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </article>
                )
              })}

              {showMoreCount < rankedRoutes.length && (
                <button type="button" className={styles.showMoreButton} onClick={() => setShowMoreCount((count) => count + 5)}>
                  Show More Routes
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {mode === MODE_SPECIFIC && (
        <section className={styles.resultsSection}>
          <h2>Specific Mon Search</h2>
          <p className={styles.routeMeta}>Pick a species, optional route, level, and alpha flag to run a direct recommendation. Alpha mode forces catch rate to 10.</p>

          {customPokemonResult?.selected ? (
            <article className={styles.pokemonCard}>
              <div className={styles.pokemonHeader}>
                <img
                  src={getLocalPokemonGif(customPokemonResult.pokemonName)}
                  alt={formatPokemonDisplayName(customPokemonResult.pokemonName)}
                  onError={onGifError(customPokemonResult.pokemonName, false)}
                  loading="lazy"
                />
                <div>
                  <h3>{formatPokemonDisplayName(customPokemonResult.pokemonName)}</h3>
                  <p>Route: {customPokemonRouteEntry ? `${customPokemonRouteEntry.region} - ${customPokemonRouteEntry.displayName}` : 'N/A'}</p>
                  {customPokemonSelection?.routeWasAutoSelected && (
                    <p>Location left blank, so this route was auto-selected as the best match.</p>
                  )}
                  <p>{selectedPriorityLabel}: {customPokemonResult.selected.ball} ({formatPercent(customPokemonResult.selected.chance)})</p>
                  <p>Catch Chance: {formatPercent(customPokemonResult.selected.chance)}</p>
                  <p>Catch Rate: {customPokemonResult.catchRate}</p>
                </div>
              </div>

              <section className={styles.featuredRecommendation}>
                <div className={styles.featuredRecommendationHeader}>
                  <span className={styles.featuredRecommendationLabel}>{selectedPriorityLabel}:</span>
                  <strong className={styles.featuredRecommendationChoice}>{customPokemonResult.selected.ball} <span>{formatPercent(customPokemonResult.selected.chance)}</span></strong>
                </div>
                <div className={styles.featuredRecommendationStats}>
                  <div>
                    <span>Expected Cost</span>
                    <strong>{formatMoney(customPokemonResult.selected.expectedCost)}</strong>
                  </div>
                  <div>
                    <span>Expected Turns</span>
                    <strong>{formatExpectedTurns(customPokemonResult.selected.expectedTurnsToSuccess)}</strong>
                  </div>
                </div>
              </section>
              {buildComparisonRows(customPokemonResult, priority).map((entry) => (
                <div key={`specific-${entry.key}`} className={styles.recommendationLine}>
                  <span>{entry.label}</span>
                  <strong>{entry.value}</strong>
                </div>
              ))}

              <details className={styles.breakdown}>
                <summary>Show ball breakdown</summary>
                <p className={styles.routeMeta}>
                  Catch Formula: chance% = (min(255, floor(((300 - 2 x HP%) / 300) x BallMultiplier x CatchRate x StatusMod)) / 255) x 100
                </p>
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Ball</th>
                        <th>Modifier</th>
                        <th>Catch Value</th>
                        <th>Catch</th>
                        <th>Turns</th>
                        <th>Price</th>
                        <th>Expected Cost</th>
                        <th>Formula Inputs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customPokemonResult.analysis.map((entry) => (
                        <tr key={`custom-${customPokemonResult.pokemonName}-${entry.ballId}`} className={!entry.available ? styles.unavailableRow : ''}>
                          <td>{entry.ball}</td>
                          <td>{entry.multiplier.toFixed(1)}x</td>
                          <td>{entry.catchValue}</td>
                          <td>{formatPercent(entry.chance)}</td>
                          <td>{formatTurns(entry.turns)}</td>
                          <td>{entry.price == null ? 'N/A' : formatMoney(entry.price)}</td>
                          <td>{formatMoney(entry.expectedCost)}</td>
                          <td>{entry.available ? `HP%: ${entry.hpPercent} | CatchRate: ${entry.catchRate} | StatusMod: ${entry.statusMod}` : `Not viable - ${entry.availabilityNote}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </article>
          ) : (
            <p className={styles.routeMeta}>Select a valid Pokemon to run specific analysis. Route is optional.</p>
          )}
        </section>
      )}

      {mode === MODE_CATCH_EVENTS && (
        <section className={styles.resultsSection}>
          <h2>Catch Events</h2>
          <p className={styles.routeMeta}>
            Select a PvE catch event from Official Event Calendar. Only ongoing/upcoming events are listed. Valid entries are read directly from each event table.
          </p>

          {isOfficialEventsLoading && (
            <p className={styles.routeMeta}>Loading Official Event Calendar catch events...</p>
          )}

          {!isOfficialEventsLoading && officialCatchEvents.length === 0 && (
            <p className={styles.routeMeta}>No PvE catch events found in Official Event Calendar right now.</p>
          )}

          {officialCatchEvents.length > 0 && (
            <div className={styles.catchEventList}>
              {officialCatchEvents.map((event) => {
                const isEnabled = enabledCatchEventLink === event.id
                return (
                  <article
                    key={event.id}
                    className={`${styles.catchEventCard} ${isEnabled ? styles.catchEventCardActive : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setEnabledCatchEventLink(event.id)}
                    onKeyDown={(eventKey) => {
                      if (eventKey.key === 'Enter' || eventKey.key === ' ') {
                        eventKey.preventDefault()
                        setEnabledCatchEventLink(event.id)
                      }
                    }}
                  >
                    <div>
                      <h3>{event.title}</h3>
                      <p>{event.localStartLabel}</p>
                      {event.link && (
                        <a href={event.link} target="_blank" rel="noopener noreferrer" className={styles.catchEventLink}>
                          View forum event
                        </a>
                      )}
                    </div>
                    <p className={styles.routeMeta}>{isEnabled ? 'Selected' : 'Click to select event'}</p>
                  </article>
                )
              })}
            </div>
          )}

          {enabledOfficialCatchEvent && (
            <article className={styles.catchEventResultsCard}>
              <h3>{enabledOfficialCatchEvent.title}</h3>
              <p className={styles.routeMeta}>Route: {enabledOfficialCatchEvent.location || 'Unknown'}</p>

              {catchEventRecommendations.length === 0 ? (
                <p className={styles.routeMeta}>No accepted entries were found in this event table.</p>
              ) : (
                <div className={styles.catchEventTableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Sprite</th>
                        <th>Pokemon</th>
                        <th>Bonus</th>
                        <th>Best Ball</th>
                        <th>Best Catch Rate</th>
                            <th>Turns</th>
                            <th>Setup</th>
                        <th>Expected Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {catchEventRecommendations.map((entry) => (
                        <tr key={entry.id}>
                          <td>
                            <img
                              src={getLocalPokemonGif(entry.canonicalName || entry.pokemonName)}
                              alt={formatPokemonDisplayName(entry.pokemonName)}
                              onError={onGifError(entry.canonicalName || entry.pokemonName, false)}
                              loading="lazy"
                              className={styles.catchEventPokemonGif}
                            />
                          </td>
                          <td>{formatPokemonDisplayName(entry.pokemonName)}</td>
                              <td className={entry.bonus > 0 ? styles.positiveBonus : ''}>{entry.bonus}</td>
                          <td>{entry.result?.selected?.ball || 'Unavailable'}</td>
                          <td>{entry.result?.selected ? formatPercent(entry.result.selected.chance) : 'N/A'}</td>
                              <td>{entry.result?.selected ? formatTurnSummary(entry.result.selected.turns) : 'N/A'}</td>
                              <td>{entry.result?.selected?.methodLabel || 'N/A'}</td>
                          <td>{entry.result?.selected ? formatMoney(entry.result.selected.expectedCost) : 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          )}
        </section>
      )}
    </div>
  )
}
