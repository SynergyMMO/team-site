import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useDatabase } from '../../hooks/useDatabase'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { useInGameClock } from '../../hooks/useInGameClock'
import { useTierData } from '../../hooks/useTierData'
import SearchBar from '../../components/SearchBar/SearchBar'
import { getAssetUrl } from '../../utils/assets'
import {
  DAY_OFFSET,
  IN_GAME_DAYS,
  formatRotationDuration,
  getAlteringCaveRotationState,
  getAlteringCaveMoveWarning,
} from '../../utils/alteringCave'
import { normalizePokemonName, onGifError, getBasePokemonName } from '../../utils/pokemon'
import { getTranslatedPokemonName } from '../../utils/translateData'
import {
  formatDangerousPokemonWarningTitle,
  getDangerousPokemonWarnings,
} from '../../utils/dangerousPokemonWarnings'
import { API } from '../../api/endpoints'
import alteringCaveData from '../../data/altering_cave_rotations.json'
import generationData from '../../data/generation.json'
import pokemonData from '../../data/pokemmo_data/pokemon-data.json'
import styles from './Pokedex.module.css'
import { useTranslation } from 'react-i18next'

function parseLocationSearch(value) {
  const text = String(value || '')
  const separator = ' - '
  const separatorIndex = text.lastIndexOf(separator)

  if (separatorIndex === -1) {
    return { routeName: text, regionName: '' }
  }

  return {
    routeName: text.slice(0, separatorIndex),
    regionName: text.slice(separatorIndex + separator.length),
  }
}

function isAlteringCaveSearch(value) {
  return String(value || '').toLowerCase().replace(/-/g, ' ').includes('altering cave')
}

function normalizeLocationValue(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizePokemonType(value) {
  return String(value || '').trim().toUpperCase()
}

function PokemonIndex() {
  const { t } = useTranslation()
  const pokemon = Object.entries(pokemonData)

  return (
    <details className={styles.pokemonIndex}>
      <summary>Browse all {pokemon.length} Pokémon</summary>
      <p>{t('pokedex.description')}</p>
      <ul>
        {pokemon.map(([key, details]) => {
          const slug = key.toLowerCase().replace(/\s/g, '-')
          const name = details.displayName || key
          return (
            <li key={key}>
              <Link to={`/pokemon/${slug}/`}>{name}</Link>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

export default function Pokedex() {
  const { t, i18n } = useTranslation()
  const [renderClientPokemonIndex] = useState(() =>
    typeof document === 'undefined' || !document.querySelector('[data-prerender-pokemon-index]')
  )
  useEffect(() => {
    const removePrerenderedIndexOnNavigation = (event) => {
      const link = event.target.closest?.('a[href^="/"]')
      if (link && !link.pathname.startsWith('/pokedex')) {
        document.querySelector('[data-prerender-pokemon-index]')?.remove()
      }
    }

    document.addEventListener('click', removePrerenderedIndexOnNavigation)
    return () => document.removeEventListener('click', removePrerenderedIndexOnNavigation)
  }, [])

  const breadcrumbs = [
    { name: t('navigation.home'), url: '/' },
    { name: t('app.pokedexLink'), url: '/pokedex' }
  ];

  useDocumentHead({
    title: 'PokeMMO PokeDex & Pokédex | Shiny Tracker | Team Synergy',
    description: 'PokeMMO Pokédex (PokeDex) tracker with 731 Pokémon, shiny forms, encounter locations, tiers and abilities. Search and filter Pokémon to plan your next hunt.',
    canonicalPath: '/pokedex/',
    breadcrumbs: breadcrumbs
  })
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data, isLoading } = useDatabase()
  const { tierPokemon, tierLookup } = useTierData()
  useInGameClock(DAY_OFFSET, IN_GAME_DAYS)
  const [mode, setMode] = useState(() => searchParams.get('mode') || 'shiny')
  const [hideComplete, setHideComplete] = useState(() => searchParams.get('hideComplete') === '1')
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [selectedRarities, setSelectedRarities] = useState(() => searchParams.getAll('rarity'))
  const [selectedTiers, setSelectedTiers] = useState(() => searchParams.getAll('tier'))
  const [selectedEggGroups, setSelectedEggGroups] = useState(() => searchParams.getAll('egg'))
  const [eggGroupMatchMode, setEggGroupMatchMode] = useState(() => searchParams.get('eggMode') || 'any')
  const [selectedTypes, setSelectedTypes] = useState(() =>
    Array.from(new Set(searchParams.getAll('type').map(normalizePokemonType).filter(Boolean)))
  )
  const [filterAlpha, setFilterAlpha] = useState(() => searchParams.get('alpha') === '1')
  const [movesToFilterBy, setMovesToFilterBy] = useState(() => {
    const moves = searchParams.getAll('move')
    return [...moves, '', '', '', ''].slice(0, 4)
  })
  const [abilitySearch, setAbilitySearch] = useState(() => searchParams.get('ability') || '')
  const [locationSearch, setLocationSearch] = useState(() => searchParams.get('location') || '')
  const [locationSearchInput, setLocationSearchInput] = useState(() => searchParams.get('location') || '')
  const [statMinimums, setStatMinimums] = useState(() => ({
    hp: searchParams.get('hp') || '',
    attack: searchParams.get('atk') || '',
    defense: searchParams.get('def') || '',
    spAtk: searchParams.get('spa') || '',
    spDef: searchParams.get('spd') || '',
    speed: searchParams.get('spe') || ''
  }))
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [synergyDataToggle, setSynergyDataToggle] = useState(() => searchParams.get('synergy') === '1')
  const [hoverInfo, setHoverInfo] = useState(null)
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 })
  const [locationSuggestions, setLocationSuggestions] = useState([])
  const [selectedSeason, setSelectedSeason] = useState(() => {
    const season = searchParams.get('season') || ''
    return ['Spring', 'Summer', 'Autumn', 'Winter'].includes(season) ? season : ''
  })
  const infoBoxRef = useRef(null)
  const filterPanelRef = useRef(null)
  const searchTerm = search.trim().toLowerCase()
  const formatRarityKey = (value) => value.toLowerCase().trim().replace(/\s+/g, '_')
  const formatRarityLabel = (value) => {
    if (value === 'all') return 'All Encounter Types'
    if (value === 'fishing') return 'Fishing'
    return value
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }
  const nameAliasMap = {
    darmanitan: 'darmanitan-standard'
  }

  const getEncounterLocationName = (encounter = {}) => {
    return encounter.location_name_full || encounter.location_name || encounter.location || ''
  }

  const getEncounterRarityTokens = (encounter = {}) => {
    return [
      encounter.rarity,
      encounter.rarity_morning,
      encounter.rarity_day,
      encounter.rarity_night
    ]
      .filter(Boolean)
      .map(value => String(value).toLowerCase())
  }

  const isHordeEncounter = (encounter = {}) => {
    const rarityTokens = getEncounterRarityTokens(encounter)
    return encounter.is_horde_3x === true || encounter.is_horde_5x === true || rarityTokens.includes('horde')
  }

  const isLureEncounter = (encounter = {}) => {
    const type = String(encounter.type || '').toLowerCase()
    const rarityTokens = getEncounterRarityTokens(encounter)
    return type === 'lure' || rarityTokens.includes('lure')
  }

  const isFishingEncounter = (encounter = {}) => {
    const type = String(encounter.type || '').toLowerCase()
    return type.includes('rod') || type.includes('fishing')
  }

  const isWaterEncounter = (encounter = {}) => {
    const type = String(encounter.type || '').toLowerCase().trim()
    return type === 'water'
  }

  const isHeadbuttEncounter = (encounter = {}) => {
    const type = String(encounter.type || '').toLowerCase()
    return type === 'headbutt'
  }

  const isSpecialEncounter = (encounter = {}) => {
    const type = String(encounter.type || '').toLowerCase()
    const rarityTokens = getEncounterRarityTokens(encounter)
    return type.includes('special') || rarityTokens.includes('special')
  }

  const isSingleEncounter = (encounter = {}) => {
    return !isHordeEncounter(encounter)
      && !isLureEncounter(encounter)
      && !isFishingEncounter(encounter)
      && !isHeadbuttEncounter(encounter)
      && !isSpecialEncounter(encounter)
  }

  const formatEggGroupName = (group) => {
    if (!group) return ""
    const lowerGroup = group.toLowerCase()
    return t(`eggGroups.${lowerGroup}`, group.charAt(0).toUpperCase() + group.slice(1).replace('-', ' '))
  }

  const formatTypeName = (type) => {
    if (!type) return ""
    const lowerType = type.toLowerCase()
    return t(`types.${lowerType}`, type.charAt(0).toUpperCase() + type.slice(1))
  }

  const normalizeEncounterSeason = (seasonValue) => {
    const season = String(seasonValue || '').trim().toLowerCase()
    if (season === 'spring') return 'Spring'
    if (season === 'summer') return 'Summer'
    if (season === 'autumn' || season === 'fall') return 'Autumn'
    if (season === 'winter') return 'Winter'
    if (season === 'any') return 'Any'
    return ''
  }

  const matchesSelectedSeason = (encounter, selectedSeason) => {
    const normalizedEncounterSeason = normalizeEncounterSeason(encounter.season)
    const normalizedSelectedSeason = normalizeEncounterSeason(selectedSeason)

    if (!normalizedSelectedSeason) return true
    if (!normalizedEncounterSeason || normalizedEncounterSeason === 'Any') return true
    return normalizedEncounterSeason === normalizedSelectedSeason
  }

  const pokemonSpawnsInSelectedSeason = (pokemonDetails, selectedSeason) => {
    const normalizedSelectedSeason = normalizeEncounterSeason(selectedSeason)
    if (!normalizedSelectedSeason) return true

    const encounters = pokemonDetails?.location_area_encounters || []
    if (encounters.length === 0) return false

    return encounters.some(encounter => matchesSelectedSeason(encounter, normalizedSelectedSeason))
  }

  const getFilteredEncountersForPokemon = (pokemonDetails = {}, locationFilter = '', selectedSeason = '') => {
    const encounters = pokemonDetails.location_area_encounters || []
    const normalizedLocationSearch = normalizeLocationValue(locationFilter)

    return encounters.filter(encounter => {
      if (!matchesSelectedSeason(encounter, selectedSeason)) return false

      if (!normalizedLocationSearch) return true

      if (!encounter.region_name) return false
      const locationName = getEncounterLocationName(encounter)
      if (!locationName) return false
      const locationText = normalizeLocationValue(`${locationName} ${encounter.region_name}`)
      return locationText.includes(normalizedLocationSearch)
    })
  }

  const getRaritySetFromEncounters = (encounters = []) => {
    const raritySet = new Set()

    encounters.forEach(encounter => {
      const rawType = (encounter.type || '').toLowerCase()

      if (rawType.includes('rod') || rawType.includes('fishing')) {
        raritySet.add('Fishing')
      }

      const rarities = [
        encounter.rarity,
        encounter.rarity_morning,
        encounter.rarity_day,
        encounter.rarity_night
      ]

      if (rarities.some(rarity => String(rarity || '').toLowerCase() === 'lure')) {
        raritySet.add('Lure')
      }

      if (rawType.includes('headbutt')) {
        raritySet.add('Headbutt')
      }

      if (encounter.is_horde_5x === true) {
        raritySet.add('Horde 5x')
      }

      if (encounter.is_horde_3x === true) {
        raritySet.add('Horde 3x')
      }
    })

    return raritySet
  }

  const getEncounterTypeForPokemon = (pokemonName, locationSearch, selectedSeason) => {
    const lookupName = nameAliasMap[pokemonName] || pokemonName
    const pokemonDetails = pokemonData[lookupName] || {}
    const encounters = pokemonDetails.location_area_encounters || []
    const normalizedSearch = normalizeLocationValue(locationSearch)
    
    const matchingEncounters = encounters.filter(encounter => {
      if (!encounter.region_name) return false
      const locationName = getEncounterLocationName(encounter)
      if (!locationName) return false
      const locationText = normalizeLocationValue(`${locationName} ${encounter.region_name}`)
      return locationText.includes(normalizedSearch) && matchesSelectedSeason(encounter, selectedSeason)
    })

    const encounterTypes = new Set()
    matchingEncounters.forEach(encounter => {
      if (isHordeEncounter(encounter)) {
        encounterTypes.add(isWaterEncounter(encounter) ? 'Water Hordes' : 'Grass Hordes')
      }
      if (isLureEncounter(encounter)) {
        encounterTypes.add('Lure Encounters')
      }
      if (isSingleEncounter(encounter)) {
        encounterTypes.add(isWaterEncounter(encounter) ? 'Water Encounters' : 'Grass Encounters')
      }
      if (isFishingEncounter(encounter)) {
        encounterTypes.add('Fishing Encounters')
      }
      if (isHeadbuttEncounter(encounter)) {
        encounterTypes.add('Headbutt')
      }
      if (isSpecialEncounter(encounter)) {
        encounterTypes.add('Special')
      }
    })
    
    return Array.from(encounterTypes).sort()
  }

  const getEncounterTypeDesc = (type) => {
    const descriptions = {
      'Grass Hordes': 'All Pokemon found within land-based hordes on the route',
      'Water Hordes': 'All Pokemon found within water-based hordes on the route',
      'Lure Encounters': 'Any Pokemon using a lure',
      'Rares': 'Rare tier Pokemon (Tier 0-2) found in singles',
      'Grass Encounters': 'Land-based single encounters (Very Common, Common, Uncommon, Rare, Very Rare)',
      'Water Encounters': 'Water-based single encounters (Very Common, Common, Uncommon, Rare, Very Rare)',
      'Fishing Encounters': 'Any Pokemon caught within "Fishing"',
      'Headbutt': 'Any Pokemon found by using Headbutt on trees',
      'Special': 'Any Pokemon caught within "Special"'
    }
    return descriptions[type] || ''
  }

  const isMeaningfulRarity = (value) => {
    const text = String(value || '').trim()
    if (!text) return false
    const normalized = text.toLowerCase()
    return normalized !== '--' && normalized !== '---' && normalized !== 'n/a' && normalized !== 'none'
  }

  const normalizeHordePercent = (rarityValue, encounter = {}) => {
    const text = String(rarityValue || '').trim()
    if (!text) return text

    const isHorde = encounter.is_horde_3x || encounter.is_horde_5x
    if (!isHorde) return text

    const match = text.match(/^(\d+(?:\.\d+)?)%$/)
    if (!match) return text

    const value = Number(match[1])
    if (!Number.isFinite(value) || value > 5) return text

    const normalized = (value / 5) * 100
    const normalizedText = Number.isInteger(normalized)
      ? String(normalized)
      : normalized.toFixed(1).replace(/\.0$/, '')

    return `${normalizedText}%`
  }

  const getEncounterRarityDisplay = (matchingEncounters) => {
    const periodValues = {
      Morning: new Set(),
      Day: new Set(),
      Night: new Set()
    }

    matchingEncounters.forEach(encounter => {
      if (isMeaningfulRarity(encounter.rarity_morning)) periodValues.Morning.add(normalizeHordePercent(encounter.rarity_morning, encounter))
      if (isMeaningfulRarity(encounter.rarity_day)) periodValues.Day.add(normalizeHordePercent(encounter.rarity_day, encounter))
      if (isMeaningfulRarity(encounter.rarity_night)) periodValues.Night.add(normalizeHordePercent(encounter.rarity_night, encounter))
    })

    const parts = []
    if (periodValues.Morning.size > 0) parts.push(`M ${Array.from(periodValues.Morning).join('/')}`)
    if (periodValues.Day.size > 0) parts.push(`D ${Array.from(periodValues.Day).join('/')}`)
    if (periodValues.Night.size > 0) parts.push(`N ${Array.from(periodValues.Night).join('/')}`)
    return parts.join(' • ')
  }

  const getEncounterDetailsForPokemon = (pokemonName, locationSearch, encounterType, selectedSeason) => {
    const lookupName = nameAliasMap[pokemonName] || pokemonName
    const pokemonDetails = pokemonData[lookupName] || {}
    const encounters = pokemonDetails.location_area_encounters || []
    const normalizedSearch = normalizeLocationValue(locationSearch)
    
    let matchingEncounters = encounters.filter(encounter => {
      if (!encounter.region_name) return false
      const locationName = getEncounterLocationName(encounter)
      if (!locationName) return false
      const locationText = normalizeLocationValue(`${locationName} ${encounter.region_name}`)
      return locationText.includes(normalizedSearch) && matchesSelectedSeason(encounter, selectedSeason)
    })

    if (encounterType === 'Grass Hordes') {
      matchingEncounters = matchingEncounters.filter(e => isHordeEncounter(e) && !isWaterEncounter(e))
    } else if (encounterType === 'Water Hordes') {
      matchingEncounters = matchingEncounters.filter(e => isHordeEncounter(e) && isWaterEncounter(e))
    } else if (encounterType === 'Lure Encounters') {
      matchingEncounters = matchingEncounters.filter(e => isLureEncounter(e))
    } else if (encounterType === 'Grass Encounters') {
      matchingEncounters = matchingEncounters.filter(e => isSingleEncounter(e) && !isWaterEncounter(e))
    } else if (encounterType === 'Water Encounters') {
      matchingEncounters = matchingEncounters.filter(e => isSingleEncounter(e) && isWaterEncounter(e))
    } else if (encounterType === 'Fishing Encounters') {
      matchingEncounters = matchingEncounters.filter(e => isFishingEncounter(e))
    } else if (encounterType === 'Headbutt') {
      matchingEncounters = matchingEncounters.filter(e => isHeadbuttEncounter(e))
    } else if (encounterType === 'Special') {
      matchingEncounters = matchingEncounters.filter(e => isSpecialEncounter(e))
    }

    const rarities = new Set()
    const rarityOrder = ['very common', 'common', 'uncommon', 'rare', 'very rare']
    let primaryRarity = null
    let hasNormalGrass = false
    let hasDarkGrass = false
    let hasPheno = false
    let hasWater = false
    let hasHeadbutt = false
    let hasRocks = false
    let highestRod = null
    const rodOrder = ['super rod', 'good rod', 'old rod']
    
    matchingEncounters.forEach(encounter => {
      const rarity = String(encounter.rarity || '').toLowerCase().trim()
      const type = (encounter.type || '').toLowerCase()
      const region = (encounter.region_name || '').toLowerCase()
      
      if (rarityOrder.includes(rarity)) {
        rarities.add(rarity)
        if (!primaryRarity || rarityOrder.indexOf(rarity) < rarityOrder.indexOf(primaryRarity)) {
          primaryRarity = rarity
        }
      }

      if (type === 'grass' && region === 'unova') {
        hasNormalGrass = true
      }
      if (type === 'dark grass') {
        hasDarkGrass = true
      }
      if (type === 'water') {
        hasWater = true
      }
      if ((type.includes('special') || rarity === 'special') && region === 'unova') {
        hasPheno = true
      }
      if (type === 'headbutt') {
        hasHeadbutt = true
      }
      if (type === 'rocks') {
        hasRocks = true
      }
      
      rodOrder.forEach(rod => {
        if (type.includes(rod) && (!highestRod || rodOrder.indexOf(rod) < rodOrder.indexOf(highestRod))) {
          highestRod = rod
        }
      })
    })

    const grassTypes = []
    
    if (hasPheno) {
      grassTypes.push('Pheno')
    } else {
      if (hasNormalGrass && hasDarkGrass) {
        grassTypes.push('Both Grass')
      } else if (hasNormalGrass) {
        grassTypes.push('Grass')
      } else if (hasDarkGrass) {
        grassTypes.push('Dark Grass')
      }
    }
    
    if (hasWater && (Array.from(rarities).includes('lure') || matchingEncounters.some(e => (e.rarity || '').toLowerCase() === 'lure' || (e.type || '').toLowerCase() === 'lure'))) {
      grassTypes.push('Water')
    }
    
    if (hasRocks) {
      grassTypes.push('Rock Smash')
    }

    if (highestRod) {
      const rodLabel = highestRod.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
      grassTypes.push(rodLabel)
    }
    
    const encounterRarityDisplay = getEncounterRarityDisplay(matchingEncounters)

    return {
      rarities: Array.from(rarities),
      primaryRarity,
      grassTypes,
      encounterRarityDisplay,
      dangerousWarnings: getDangerousPokemonWarnings(pokemonDetails, matchingEncounters)
    }
  }

  const getRarityColor = (rarity) => {
    const colors = {
      'very common': '#90EE90',
      'common': '#228B22',
      'uncommon': '#4169E1',
      'rare': '#9370DB',
      'very rare': '#FFD700'
    }
    return colors[rarity] || '#FFFFFF'
  }

  const locationIndex = useMemo(() => {
  const index = new Map()

  Object.entries(pokemonData).forEach(([key, details]) => {
    const encounters = details.location_area_encounters || []

    const locationSearchTargets = encounters
      .map(encounter => {
        const locationName = getEncounterLocationName(encounter)
        if (!locationName || !encounter.region_name) return ''
        return normalizeLocationValue(`${locationName} ${encounter.region_name}`)
      })
      .filter(Boolean)

    const locationText = locationSearchTargets.join(' ')

    const raritySet = new Set()

    encounters.forEach(encounter => {
      const rawType = (encounter.type || '').toLowerCase()

      // Fishing
      if (rawType.includes('rod')) {
        raritySet.add('Fishing')
      }

      // Lure
      const rarities = [
        encounter.rarity_morning,
        encounter.rarity_day,
        encounter.rarity_night
      ]

      if (rarities.some(rarity => rarity === 'Lure')) {
        raritySet.add('Lure')
      }

      // Headbutt
      if (rawType.includes('headbutt')) {
        raritySet.add('Headbutt')
      }

      // Horde 5x
      if (encounter.is_horde_5x === true) {
        raritySet.add('Horde 5x')
      }

      // Horde 3x
      if (encounter.is_horde_3x === true) {
        raritySet.add('Horde 3x')
      }
    })

    if (locationText || raritySet.size) {
      index.set(key, {
        locationText,
        locationSearchTargets,
        raritySet
      })
    }
  })

  return index
}, [pokemonData])

const rarityOptions = useMemo(() => {
  const options = new Set()

  locationIndex.forEach(entry => {
    if (!entry || !entry.raritySet) return

    entry.raritySet.forEach(value => {
      options.add(value)
    })
  })

  const sorted = Array.from(options).sort((a, b) => {
    const order = [
      'Fishing',
      'Lure',
      'Headbutt',
      'Horde 5x',
      'Horde 3x'
    ]

    return order.indexOf(a) - order.indexOf(b)
  })

  return ['all', ...sorted]
}, [locationIndex])

  const tierOptions = useMemo(() => {
    const tiers = Object.keys(tierPokemon || {})
    const sorted = tiers.sort((a, b) => {
      const aNum = parseInt(a.replace(/\D/g, ''), 10)
      const bNum = parseInt(b.replace(/\D/g, ''), 10)
      return aNum - bNum
    })
    return ['all', ...sorted]
  }, [tierPokemon])
  
  const eggGroupIndex = useMemo(() => {
    const index = new Map()
    Object.entries(pokemonData).forEach(([key, details]) => {
      if (synergyDataToggle && (details.is_legendary || details.is_mythical)) {
        return
      }
      const eggGroups = details.egg_groups || []
      if (eggGroups.length > 0) {
        index.set(key, eggGroups)
      }
    })
    return index
  }, [synergyDataToggle])
  
  const eggGroupOptions = useMemo(() => {
    const options = new Set()
    eggGroupIndex.forEach(groups => {
      groups.forEach(group => options.add(group))
    })
    const sorted = Array.from(options).sort()
    return ['all', ...sorted]
  }, [eggGroupIndex])
  
  const typeIndex = useMemo(() => {
    const index = new Map()
    Object.entries(pokemonData).forEach(([key, details]) => {
      const types = Array.from(new Set((details.types || []).map(normalizePokemonType).filter(Boolean)))
      if (types.length > 0) {
        index.set(key, types)
      }
    })
    return index
  }, [])
  
  const typeOptions = useMemo(() => {
    const options = new Set()
    typeIndex.forEach(types => {
      types.forEach(type => options.add(type))
    })
    const sorted = Array.from(options).sort()
    return ['all', ...sorted]
  }, [typeIndex])
  
  const abilityIndex = useMemo(() => {
    const index = new Map()
    Object.entries(pokemonData).forEach(([key, details]) => {
      const abilities = details.abilities || []
      if (abilities.length > 0) {
        const abilityNames = abilities.map(a => a.name).filter(Boolean)
        if (abilityNames.length > 0) {
          index.set(key, abilityNames)
        }
      }
    })
    return index
  }, [])
  
  const abilityOptions = useMemo(() => {
    const options = new Set()
    abilityIndex.forEach(abilities => {
      abilities.forEach(ability => options.add(ability))
    })
    const sorted = Array.from(options).sort()
    return ['all', ...sorted]
  }, [abilityIndex])
  
  const locationOptions = useMemo(() => {
    const options = new Set()
    Object.entries(pokemonData).forEach(([_, details]) => {
      const encounters = details.location_area_encounters || []
      encounters.forEach(encounter => {
        const locationName = getEncounterLocationName(encounter)
        if (locationName && encounter.region_name) {
          const locationText = `${locationName} - ${encounter.region_name}`
          options.add(locationText)
        }
      })
    })
    options.add('Altering Cave - Hoenn')
    const sorted = Array.from(options).sort()
    return sorted
  }, [])
  
  const searchSuggestions = useMemo(() => {
    const suggestions = new Set()
    
    Object.entries(generationData).forEach(([_, speciesGroups]) => {
      speciesGroups.forEach(group => {
        group.forEach(pokemon => {
          suggestions.add(pokemon)
        })
      })
    })

    eggGroupOptions.forEach(group => {
      if (group !== 'all') suggestions.add(group)
    })
    
    return Array.from(suggestions).sort()
  }, [generationData, eggGroupOptions])
  
  const { globalShinies, ownerMap } = useMemo(() => {
    if (!data) return { globalShinies: new Set(), ownerMap: new Map() }
    const gs = new Set()
    const om = new Map()
    Object.entries(data).forEach(([player, playerData]) => {
      Object.values(playerData.shinies).forEach(entry => {
        const name = normalizePokemonName(entry.Pokemon)
        if (!entry.Sold || entry.Sold.toLowerCase() !== 'yes') {
          gs.add(name)
          if (!om.has(name)) om.set(name, [])
          om.get(name).push(player)
        }
      })
    })
    return { globalShinies: gs, ownerMap: om }
  }, [data])



  useEffect(() => {
    if (!synergyDataToggle) {
      setHideComplete(false)
    } else {
      setSelectedEggGroups([])
    }
  }, [synergyDataToggle])

  useEffect(() => {
    setHoverInfo(null)
  }, [])

  useEffect(() => {
    setHoverInfo(null)

    if (location.state?.locationSearch) {
      setLocationSearchInput(location.state.locationSearch)
      setLocationSearch(location.state.locationSearch)
    }
  }, [location.state?.locationSearch])

  useEffect(() => {
    const next = new URLSearchParams()
    if (search.trim()) next.set('q', search.trim())
    if (locationSearch.trim()) next.set('location', locationSearch)
    if (abilitySearch.trim()) next.set('ability', abilitySearch.trim())
    selectedRarities.forEach(r => next.append('rarity', r))
    selectedTiers.forEach(t => next.append('tier', t))
    selectedEggGroups.forEach(e => next.append('egg', e))
    if (eggGroupMatchMode !== 'any') next.set('eggMode', eggGroupMatchMode)
    selectedTypes.forEach(t => next.append('type', t))
    if (filterAlpha) next.set('alpha', '1')
    movesToFilterBy.filter(m => m.trim()).forEach(m => next.append('move', m.trim()))
    if (statMinimums.hp && statMinimums.hp !== '0') next.set('hp', statMinimums.hp)
    if (statMinimums.attack && statMinimums.attack !== '0') next.set('atk', statMinimums.attack)
    if (statMinimums.defense && statMinimums.defense !== '0') next.set('def', statMinimums.defense)
    if (statMinimums.spAtk && statMinimums.spAtk !== '0') next.set('spa', statMinimums.spAtk)
    if (statMinimums.spDef && statMinimums.spDef !== '0') next.set('spd', statMinimums.spDef)
    if (statMinimums.speed && statMinimums.speed !== '0') next.set('spe', statMinimums.speed)
    if (selectedSeason) next.set('season', selectedSeason)
    if (mode !== 'shiny') next.set('mode', mode)
    if (hideComplete) next.set('hideComplete', '1')
    if (synergyDataToggle) next.set('synergy', '1')
    setSearchParams(next, { replace: true })
  }, [search, locationSearch, abilitySearch, selectedRarities, selectedTiers, selectedEggGroups, eggGroupMatchMode, selectedTypes, filterAlpha, movesToFilterBy, statMinimums, selectedSeason, mode, hideComplete, synergyDataToggle, setSearchParams])

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 600) {
        setIsFilterPanelOpen(false)
      }
    }

    window.addEventListener('resize', handleResize)
    
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  const formatSelectionSummary = (selected, options, labelFn, emptyLabel) => {
    if (selected.length === 0) return emptyLabel
    const ordered = options.filter(option => selected.includes(option))
    const labels = ordered.map(labelFn)
    if (labels.length <= 2) return labels.join(', ')
    return `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`
  }

  const showInfoBoxForTarget = useCallback((target, text) => {
    if (!target || !text) return

    setHoverInfo(text)

    const rect = target.getBoundingClientRect()
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const infoBoxWidth = 320

    let xPos = rect.right + 8
    if (xPos + infoBoxWidth > viewportWidth) {
      xPos = rect.left - infoBoxWidth - 8
    }

    xPos = Math.max(8, Math.min(xPos, viewportWidth - infoBoxWidth - 8))

    const yPos = rect.top

    requestAnimationFrame(() => {
      if (!infoBoxRef.current) return

      const realHeight = infoBoxRef.current.offsetHeight

      const clampedY = Math.max(
        8,
        Math.min(yPos, viewportHeight - realHeight - 8)
      )

      setHoverPos({ x: xPos, y: clampedY })
    })

    setHoverPos({ x: xPos, y: yPos })
  }, [])

  const handleMouseOver = useCallback((e) => {
      const target = e.target
      if (target.tagName !== 'IMG') return

      const dangerousWarningText = target.dataset.dangerousWarning || ''
      const pokemonName = normalizePokemonName(target.alt)
      const lookupName = nameAliasMap[pokemonName] || pokemonName
      const pokemonDetails = pokemonData[lookupName] || {}
      const owners = synergyDataToggle && target.classList.contains(styles.complete)
        ? ownerMap.get(pokemonName) || []
        : []

      const counts = owners.reduce((acc, name) => {
        acc[name] = (acc[name] || 0) + 1
        return acc
      }, {})

      const formattedOwners = Object.entries(counts).map(([name, count]) =>
        count > 1 ? `${name}\u00A0(${count})` : name
      )

      const infoLines = [dangerousWarningText].filter(Boolean)
      if (synergyDataToggle) {
        infoLines.push(`Owned by: ${formattedOwners.length ? formattedOwners.join(', ') : 'No one yet'}`)
      } else {
        const displayName = getTranslatedPokemonName(target.alt, i18n.language)
        const pokemonInfo = [displayName]
        if (pokemonDetails.shiny_tier !== undefined && pokemonDetails.shiny_tier !== null) {
          pokemonInfo.push(`${t('pokemonDetail.pokedexCardShinyTier')}: Tier ${pokemonDetails.shiny_tier}`)
        }
        if (Array.isArray(pokemonDetails.egg_groups) && pokemonDetails.egg_groups.length) {
          pokemonInfo.push(`${t('pokemonDetail.pokedexCardEggGroups')}: ${pokemonDetails.egg_groups.join(', ')}`)
        }
        if (Array.isArray(pokemonDetails.types) && pokemonDetails.types.length) {
          pokemonInfo.push(`${t('pokemonDetail.pokedexCardTypes')}: ${pokemonDetails.types.map(formatTypeName).join(', ')}`)
        }
        if (pokemonDetails.capture_rate !== undefined && pokemonDetails.capture_rate !== null) {
          pokemonInfo.push(`${t('pokemonDetail.pokedexCardCatchRate')}: ${pokemonDetails.capture_rate}`)
        }
        if (pokemonDetails.alpha) pokemonInfo.push(`${t('pokemonDetail.pokedexCardAlpha')}: ${pokemonDetails.alpha === 'yes' ? t('app.yes') : t('app.no')}`)
        infoLines.push(pokemonInfo.join('\n'))
      }
      infoLines.push(t('pokedex.detailsInstruction'))

      showInfoBoxForTarget(target, infoLines.join('\n\n'))
    }, [ownerMap, showInfoBoxForTarget, synergyDataToggle, i18n.language, t])



  const handleMouseOut = useCallback((e) => {
    if (e.target.tagName === 'IMG') setHoverInfo(null)
  }, [])

  const hasActiveFilters = () => {
    return (
      searchTerm ||
      selectedRarities.length > 0 ||
      selectedTiers.length > 0 ||
      selectedEggGroups.length > 0 ||
      selectedTypes.length > 0 ||
      movesToFilterBy.some(m => m.trim()) ||
      abilitySearch.trim() ||
      Object.values(statMinimums).some(v => v && v !== '0') ||
      locationSearch.trim() ||
      selectedSeason
    )
  }

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (searchTerm) count++
    if (locationSearch.trim()) count++
    if (selectedRarities.length > 0) count++
    if (selectedTiers.length > 0) count++
    if (selectedEggGroups.length > 0) count++
    if (selectedTypes.length > 0) count++
    if (abilitySearch.trim()) count++
    if (filterAlpha) count++
    if (movesToFilterBy.some(m => m.trim())) count++
    if (Object.values(statMinimums).some(v => v && v !== '0')) count++
    if (selectedSeason) count++
    return count
  }, [searchTerm, locationSearch, selectedRarities, selectedTiers, selectedEggGroups, selectedTypes, abilitySearch, filterAlpha, movesToFilterBy, statMinimums, selectedSeason])

  const shouldHideUnobtainable = () => {
    if (selectedEggGroups.some(group => group.toLowerCase() === 'legendary')) {
      return false
    }
    return hasActiveFilters()
  }

  const matchesStatSearch = (pokemonDetails, hideUnobtainable = true) => {
  if (hideUnobtainable && pokemonDetails.obtainable === false) {
    return false
  }

  const stats = pokemonDetails.stats || {}

  const statNameMap = {
    hp: 'hp',
    attack: 'attack',
    defense: 'defense',
    spAtk: 'sp_attack',
    spDef: 'sp_defense',
    speed: 'speed'
  }

  for (const [statKey, minValue] of Object.entries(statMinimums)) {
    if (minValue === '' || minValue === '0') continue

    const minimum = parseInt(minValue, 10)
    if (!Number.isFinite(minimum)) continue

    const statName = statNameMap[statKey]
    const pokemonStat = Number(stats[statName]) || 0

    if (pokemonStat < minimum) {
      return false
    }
  }

  return true
}

  const clearAllFilters = () => {
    setSearch('')
    setSelectedRarities([])
    setSelectedTiers([])
    setSelectedEggGroups([])
    setEggGroupMatchMode('any')
    setSelectedTypes([])
    setFilterAlpha(false)
    setMovesToFilterBy(['', '', '', ''])
    setAbilitySearch('')
    setLocationSearch('')
    setLocationSearchInput('')
    setLocationSuggestions([])
    setSelectedSeason('')
    setStatMinimums({
      hp: '',
      attack: '',
      defense: '',
      spAtk: '',
      spDef: '',
      speed: ''
    })
    setHideComplete(false)
    setIsFilterPanelOpen(false)
  }

  const sliderIndex = mode === 'shiny' ? 0 : 1

  if (isLoading) {
    return (
      <>
        <div className="message">{t('common.loading')}</div>
        {renderClientPokemonIndex && <PokemonIndex />}
      </>
    )
  }

  return (
    <div>
      <h1>
        {t('pokedex.title')}
        <Link to="/admin" className="invisible-link">!</Link>
      </h1>

      <h5 className={styles.instructionText}>{t('pokedex.detailsInstruction')}</h5>
      <img src={getAssetUrl('images/pagebreak.png')} alt="" className="pagebreak" />

      <button
        className={`${styles.filterToggleButton} ${isFilterPanelOpen ? styles.active : ''}`}
        onClick={() => setIsFilterPanelOpen(!isFilterPanelOpen)}
        aria-label={t('accessibility.toggleFilters')}
        aria-expanded={isFilterPanelOpen}
        data-filter-button
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
        </svg>
        <span>{t('pokedex.filters')}</span>
        {activeFilterCount > 0 && (
          <span className={styles.filterBadge}>{activeFilterCount}</span>
        )}
      </button>

      {isFilterPanelOpen && (
        <div className={styles.filterPanel} ref={filterPanelRef} data-filter-panel>
          <div className={styles.filterPanelContent}>

            {/* Header */}
            <div className={styles.filterPanelHeader}>
              <h2 className={styles.filterPanelTitle}>{t('pokedex.filters')}</h2>
              {activeFilterCount > 0 && (
                <button className={styles.filterResetBtn} onClick={clearAllFilters}>
                  {t('common.resetAll')} ({activeFilterCount})
                </button>
              )}
            </div>

            {/* TOP ROW: Location + Encounter Types */}
            <div className={styles.filterTopRow}>
              {/* Location */}
              <div className={`${styles.filterSection} ${styles.filterLocationSection}`}>
                <h4 className={styles.filterSectionTitle}>{t('pokedex.location')}</h4>
                <div className={styles.filterInputGroup}>
                  <input
                    type="text"
                    placeholder="Search locations..."
                    value={locationSearchInput}
                    onChange={(e) => {
                      const value = e.target.value
                      setLocationSearchInput(value)
                      if (!value.trim()) {
                        setLocationSearch('')
                        setLocationSuggestions([])
                      } else {
                        const filtered = locationOptions.filter(loc =>
                          loc.toLowerCase().includes(value.toLowerCase())
                        )
                        setLocationSuggestions(filtered.slice(0, 8))
                      }
                    }}
                    className={styles.filterInput}
                  />
                  {locationSuggestions.length > 0 && (
                    <div className={styles.filterSuggestionsList}>
                      {locationSuggestions.map((loc) => (
                        <button
                          key={loc}
                          onClick={() => {
                            setLocationSearchInput(loc)
                            setLocationSearch(loc)
                            setLocationSuggestions([])
                          }}
                          className={styles.filterSuggestionItem}
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  )}
                  {locationSearch.trim() && (
                    <button
                      onClick={() => {
                        setLocationSearch('')
                        setLocationSearchInput('')
                        setLocationSuggestions([])
                      }}
                      className={styles.filterClearBtn}
                    >
                      {t('common.clear')}
                    </button>
                  )}
                </div>
              </div>

              {/* Encounter Types */}
              <div className={styles.filterSection}>
                <h4 className={styles.filterSectionTitle}>{t('pokedex.encounterTypes')}</h4>
                <div className={styles.filterTagsRow}>
                  <button
                    onClick={() => setSelectedRarities([])}
                    className={`${styles.filterTag} ${selectedRarities.length === 0 ? styles.filterTagActive : ''}`}
                  >
                    {t('common.all')}
                  </button>
                  {rarityOptions.filter(o => o !== 'all').map(option => (
                    <button
                      key={option}
                      onClick={() => setSelectedRarities(prev =>
                        prev.includes(option) ? prev.filter(v => v !== option) : [...prev, option]
                      )}
                      className={`${styles.filterTag} ${selectedRarities.includes(option) ? styles.filterTagActive : ''}`}
                    >
                      {formatRarityLabel(option)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Types - Full Width */}
            <div className={styles.filterSection}>
              <h4 className={styles.filterSectionTitle}>{t('pokedex.types')}</h4>
              <div className={styles.filterTypesContainer}>
                <button
                  className={`${styles.filterTypeLabel} ${selectedTypes.length === 0 ? styles.typeActive : ''}`}
                  onClick={() => setSelectedTypes([])}
                >
                  {t('common.all')}
                </button>
                {typeOptions.filter(o => o !== 'all').map(option => (
                  <button
                    key={option}
                    className={`${styles.filterTypeLabel} ${styles[`type-${option.toLowerCase()}`]} ${selectedTypes.includes(option) ? styles.typeActive : ''}`}
                    onClick={(e) => {
                      e.preventDefault()
                      setSelectedTypes(prev =>
                        prev.includes(option) ? prev.filter(v => v !== option) : [...prev, option]
                      )
                    }}
                  >
                    {formatTypeName(option)}
                  </button>
                ))}
              </div>
            </div>

            {/* MID ROW: Tiers + Egg Groups + Ability/Alpha */}
            <div className={styles.filterMidRow}>
              {/* Season */}
              <div className={styles.filterSection}>
                <h4 className={styles.filterSectionTitle}>{t('pokedex.season')}</h4>
                <select
                  value={selectedSeason}
                  onChange={(e) => setSelectedSeason(e.target.value)}
                  className={`${styles.filterEssentialSelect} ${styles.seasonSelect}`}
                >
                  <option value="">{t('pokedex.allSeasons')}</option>
                  <option value="Spring">{t('common.spring')}</option>
                  <option value="Summer">{t('common.summer')}</option>
                  <option value="Autumn">{t('common.autumn')}</option>
                  <option value="Winter">{t('common.winter')}</option>
                </select>
              </div>

              {/* Tiers */}
              <div className={styles.filterSection}>
                <h4 className={styles.filterSectionTitle}>{t('pokedex.tiers')}</h4>
                <div className={styles.filterTagsRow}>
                  <button
                    onClick={() => setSelectedTiers([])}
                    className={`${styles.filterTag} ${selectedTiers.length === 0 ? styles.filterTagActive : ''}`}
                  >
                    {t('common.all')}
                  </button>
                  {tierOptions.filter(o => o !== 'all').map(option => (
                    <button
                      key={option}
                      onClick={() => setSelectedTiers(prev =>
                        prev.includes(option) ? prev.filter(v => v !== option) : [...prev, option]
                      )}
                      className={`${styles.filterTag} ${selectedTiers.includes(option) ? styles.filterTagActive : ''}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {/* Egg Groups */}
              <div className={styles.filterSection}>
                <h4 className={styles.filterSectionTitle}>{t('pokedex.eggGroups')}</h4>
                <div className={styles.filterTagsRow}>
                  {selectedEggGroups.length > 0 && (
                    <select
                      value={eggGroupMatchMode}
                      onChange={(e) => setEggGroupMatchMode(e.target.value)}
                      className={styles.filterEssentialSelect}
                      style={{ minWidth: '70px' }}
                    >
                      <option value="any">{t('pokedex.anyOf')}</option>
                      <option value="both">{t('pokedex.both')}</option>
                    </select>
                  )}
                  <button
                    onClick={() => setSelectedEggGroups([])}
                    className={`${styles.filterTag} ${selectedEggGroups.length === 0 ? styles.filterTagActive : ''}`}
                  >
                    {t('common.all')}
                  </button>
                  {eggGroupOptions.filter(o => o !== 'all').map(option => (
                    <button
                      key={option}
                      onClick={() => {
                        setSelectedEggGroups(prev => {
                          if (prev.includes(option)) return prev.filter(g => g !== option)
                          if (prev.length < 2) return [...prev, option]
                          return prev
                        })
                      }}
                      className={`${styles.filterTag} ${selectedEggGroups.includes(option) ? styles.filterTagActive : ''}`}
                    >
                      {formatEggGroupName(option)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ability + Alpha */}
              <div className={styles.filterSection}>
                <h4 className={styles.filterSectionTitle}>{t('pokedex.ability')}</h4>
                <input
                  type="text"
                  placeholder={t('pokedex.enterAbilityName')}
                  value={abilitySearch}
                  onChange={(e) => setAbilitySearch(e.target.value)}
                  className={styles.filterInput}
                  style={{ marginBottom: '10px' }}
                />
                <label className={styles.filterAlphaLabel}>
                  <input
                    type="checkbox"
                    checked={filterAlpha}
                    onChange={(e) => setFilterAlpha(e.target.checked)}
                    className={styles.filterAlphaCheckbox}
                  />
                  <span>{t('pokedex.hiddenAbilityOnly')}</span>
                </label>
              </div>
            </div>

            {/* Advanced Filters Toggle */}
            <button
              className={styles.filterAdvancedToggle}
              onClick={() => setShowAdvancedFilters(v => !v)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: showAdvancedFilters ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
              {t('pokedex.advanced')} {showAdvancedFilters ? `(${t('pokedex.movesAndBaseStats')})` : `— ${t('pokedex.movesAndBaseStats')}`}
              {(movesToFilterBy.some(m => m.trim()) || Object.values(statMinimums).some(v => v && v !== '0')) && (
                <span className={styles.filterBadge} style={{ marginLeft: '6px' }}>{t('common.active')}</span>
              )}
            </button>

            {/* Advanced: Moves + Base Stats */}
            {showAdvancedFilters && (
              <div className={styles.filterAdvancedGrid}>
                {/* Moves */}
                <div className={styles.filterSection}>
                  <h4 className={styles.filterSectionTitle}>{t('pokedex.movesUpToFour')}</h4>
                  <div className={styles.filterInputGrid}>
                    {[0, 1, 2, 3].map((i) => (
                      <input
                        key={i}
                        type="text"
                        placeholder={`Move ${i + 1}`}
                        value={movesToFilterBy[i]}
                        onChange={(e) => {
                          const newMoves = [...movesToFilterBy]
                          newMoves[i] = e.target.value
                          setMovesToFilterBy(newMoves)
                        }}
                        className={styles.filterInput}
                      />
                    ))}
                  </div>
                  {movesToFilterBy.some(m => m.trim()) && (
                    <button onClick={() => setMovesToFilterBy(['', '', '', ''])} className={styles.filterClearBtn}>
                      {t('common.clear')}
                    </button>
                  )}
                </div>

                {/* Base Stats */}
                <div className={styles.filterSection}>
                  <h4 className={styles.filterSectionTitle}>{t('pokedex.baseStatsMinimum')}</h4>
                  <div className={styles.filterStatsGridVertical}>
                    {[
                      { label: t('pokedex.hp'), key: 'hp' },
                      { label: t('pokedex.attack'), key: 'attack' },
                      { label: t('pokedex.defense'), key: 'defense' },
                      { label: t('pokedex.specialAttack'), key: 'spAtk' },
                      { label: t('pokedex.specialDefense'), key: 'spDef' },
                      { label: t('pokedex.speed'), key: 'speed' }
                    ].map(({ label, key }) => (
                      <div key={key} className={styles.filterStatRow}>
                        <label className={styles.filterStatLabel}>{label}</label>
                        <input
                          type="number"
                          value={statMinimums[key]}
                          onChange={(e) => setStatMinimums(prev => ({ ...prev, [key]: e.target.value }))}
                          placeholder="0"
                          min="0"
                          max="999"
                          className={styles.filterStatNumberInput}
                        />
                      </div>
                    ))}
                  </div>
                  {Object.values(statMinimums).some(v => v && v !== '0') && (
                    <button
                      onClick={() => setStatMinimums({ hp: '', attack: '', defense: '', spAtk: '', spDef: '', speed: '' })}
                      className={styles.filterClearBtn}
                    >
                      {t('common.clear')}
                    </button>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      )}
      <SearchBar
        value={search}
        onChange={setSearch}
        placeholder={t('common.searchPokemonShort')}
        suggestions={searchSuggestions}
      />

      {!(locationSearch.trim() && locationOptions.includes(locationSearch)) && (
        <div style={{ textAlign: 'center', margin: '20px 0' }}>
          <button
            className={`${styles.toggleCompleteBtn} ${synergyDataToggle ? styles.active : ''}`}
            onClick={() => setSynergyDataToggle(!synergyDataToggle)}
            style={{
              backgroundColor: synergyDataToggle ? '#4a90e2' : '#666',
              transition: 'background-color 0.3s ease'
            }}
          >
            {`Synergy PokeDex Data: ${synergyDataToggle ? t('common.enabled') : t('common.disabled')}`}
          </button>
        </div>
      )}

      {synergyDataToggle && !(locationSearch.trim() && locationOptions.includes(locationSearch)) && (
        <>
          <div className={styles.toggleContainer}>
            <div className={styles.toggle}>
              <span
                className={`${styles.option} ${mode === 'shiny' ? styles.active : ''}`}
                onClick={() => setMode('shiny')}
              >
                {t('pokedex.shinyDex')}
              </span>
              <span
                className={`${styles.option} ${mode === 'living' ? styles.active : ''}`}
                onClick={() => setMode('living')}
              >
                {t('pokedex.livingDex')}
              </span>
              <div
                className={styles.slider}
                style={{ transform: `translateX(${sliderIndex * 100}%)` }}
              />
            </div>
          </div>

          <div style={{ textAlign: 'center', margin: '20px 0' }}>
            <button
              className={styles.toggleCompleteBtn}
              onClick={() => setHideComplete(!hideComplete)}
            >
              {hideComplete ? t('pokedex.showComplete') : t('pokedex.hideComplete')}
            </button>
          </div>
        </>
      )}

      {synergyDataToggle && !(locationSearch.trim() && locationOptions.includes(locationSearch)) && (() => {
        let totalPokemon = 0
        let completedPokemon = 0
        
        Object.entries(generationData).forEach(([_, speciesGroups]) => {
          const speciesCompleteSet = new Set()
          if (mode === 'shiny') {
            speciesGroups.forEach(group => {
              if (group.some(p => globalShinies.has(normalizePokemonName(p)))) {
                group.forEach(p => speciesCompleteSet.add(normalizePokemonName(p)))
              }
            })
          }
          
          const flatPokemon = speciesGroups.flat()
          const seenPokemon = new Set()
          flatPokemon.forEach(pokemon => {
            const lowerName = pokemon.toLowerCase()
            const normalized = normalizePokemonName(pokemon)
            const lookupName = nameAliasMap[normalized] || normalized
            const locationEntry = locationIndex.get(lookupName) || { locationText: '', raritySet: new Set() }
            const pokemonTier = tierLookup[normalized] || ''
            const pokemonEggGroups = eggGroupIndex.get(lookupName) || []
            const pokemonDetails = pokemonData[lookupName] || {}
            
            const movesArray = pokemonDetails.moves || []
            const movesList = movesArray
              .map(m => {
                if (typeof m === 'string') return m.toLowerCase()
                if (m.move && typeof m.move === 'string') return m.move.toLowerCase()
                if (m.name && typeof m.name === 'string') return m.name.toLowerCase()
                return ''
              })
              .filter(m => m)
              .join(' ')
            
            if (seenPokemon.has(lowerName)) return
            seenPokemon.add(lowerName)
            
            if (synergyDataToggle) {
              const isLegendaryOrMythical = pokemonDetails.is_legendary || pokemonDetails.is_mythical
              if (isLegendaryOrMythical) return
            }

            const matchingEncounters = getFilteredEncountersForPokemon(pokemonDetails, locationSearch, selectedSeason)
            if (selectedSeason && matchingEncounters.length === 0) return

            const isComplete = mode === 'shiny' ? speciesCompleteSet.has(normalized) : globalShinies.has(normalized)
            
            if (searchTerm) {
              const matchesSearch =
                lowerName.includes(searchTerm)
                || normalized.includes(searchTerm)
              if (!matchesSearch) return
            }
            if (locationSearch.trim()) {
              if (matchingEncounters.length === 0) return
            }
            if (selectedRarities.length > 0) {
              const filteredRaritySet = getRaritySetFromEncounters(matchingEncounters)
              const matchesRarity = selectedRarities.some(value => filteredRaritySet.has(value))
              if (!matchesRarity) return
            }
            if (selectedTiers.length > 0 && !selectedTiers.includes(pokemonTier)) return
            if (selectedEggGroups.length > 0) {
              const matchesAllGroups = selectedEggGroups.every(group => {
                if (group.toLowerCase() === 'legendary') {
                  return pokemonDetails.is_legendary || pokemonDetails.is_mythical
                }
                return pokemonEggGroups.includes(group)
              })
              if (!matchesAllGroups) return
            }
            if (selectedTypes.length > 0) {
              const pokemonTypes = (pokemonDetails.types || []).map(normalizePokemonType)
              const matchesType = selectedTypes.every(type => pokemonTypes.includes(type))
              if (!matchesType) return
            }
            const filledMoves = movesToFilterBy.filter(m => m.trim())
            if (filledMoves.length > 0) {
              const pokemonMovesRaw = pokemonDetails.moves || []
              const pokemonMoveNames = pokemonMovesRaw.map(m => typeof m === 'string' ? m : m.name).filter(Boolean)
              const matchesMove = filledMoves.every(moveFilter => 
                pokemonMoveNames.some(pokemonMove => 
                  pokemonMove.toLowerCase().includes(moveFilter.toLowerCase())
                )
              )
              if (!matchesMove) return
            }
            if (abilitySearch.trim()) {
              const pokemonAbilitiesRaw = pokemonDetails.abilities || []
              const pokemonAbilityNames = pokemonAbilitiesRaw.map(a => a.name).filter(Boolean)
              const searchNormalized = abilitySearch.toLowerCase().replace(/[\s-]/g, '')
              const matchesAbility = pokemonAbilityNames.some(pokemonAbility => {
                const abilityNormalized = pokemonAbility.toLowerCase().replace(/[\s-]/g, '')
                return abilityNormalized.includes(searchNormalized)
              })
              if (!matchesAbility) return
            }
            if (!matchesStatSearch(pokemonDetails, shouldHideUnobtainable())) return
            
            totalPokemon++
            if (isComplete) completedPokemon++
          })
        })
        
        const percentage = totalPokemon > 0 ? Math.round((completedPokemon / totalPokemon) * 100) : 0
        const remaining = totalPokemon - completedPokemon
        
        return (
          <div style={{ 
            textAlign: 'center', 
            margin: '30px auto 20px',
            padding: '24px',
            maxWidth: '600px',
            backgroundColor: 'linear-gradient(135deg, rgba(20,20,30,0.9) 0%, rgba(30,25,45,0.9) 100%)',
            background: 'linear-gradient(135deg, rgba(20,20,30,0.9) 0%, rgba(30,25,45,0.9) 100%)',
            borderRadius: '16px',
            border: '2px solid',
            borderImage: 'linear-gradient(135deg, #4a90e2, #7f5fff) 1',
            boxShadow: '0 8px 32px rgba(74,144,226,0.2), inset 0 1px 0 rgba(255,255,255,0.08)'
          }}>
            <div style={{ marginBottom: '14px', fontSize: '0.85rem', color: '#aaa', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              {mode === 'shiny' ? `✨ ${t('pokedex.shinyDex')}` : `🧬 ${t('pokedex.livingDex')}`} {t('pokedex.progress')}
            </div>
            <div style={{
              width: '100%',
              height: '32px',
              backgroundColor: 'rgba(50, 50, 70, 0.6)',
              borderRadius: '16px',
              overflow: 'hidden',
              margin: '0 auto 16px',
              border: '1px solid rgba(74,144,226,0.3)',
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.5)'
            }}>
              <div style={{
                width: `${percentage}%`,
                height: '100%',
                background: percentage === 100 
                  ? 'linear-gradient(90deg, #4CAF50 0%, #66BB6A 100%)'
                  : 'linear-gradient(90deg, #4a90e2 0%, #7f5fff 100%)',
                transition: 'width 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: '13px',
                fontWeight: 'bold',
                boxShadow: percentage > 0 ? '0 0 12px rgba(74,144,226,0.6)' : 'none'
              }}>
                {percentage > 12 && `${percentage}%`}
              </div>
            </div>
            <div style={{ fontSize: '0.95rem', color: '#e0e0e0', fontWeight: '500' }}>
              <span style={{ color: '#4a90e2' }}>{completedPokemon}</span> / <span style={{ color: '#aaa' }}>{totalPokemon}</span>
              <span style={{ color: '#888', marginLeft: '12px' }}>•</span>
              <span style={{ color: remaining > 0 ? '#ff9999' : '#4CAF50', marginLeft: '12px' }}>
                {remaining} {t('pokedex.remaining')}
              </span>
            </div>
          </div>
        )
      })()}

      <div
        className={styles.showcase}
        onMouseOver={handleMouseOver}
        onMouseOut={handleMouseOut}
      >
        {locationSearch.trim() && locationOptions.includes(locationSearch) ? (
          (() => {
            const encounterTypeMap = {}
            const encounterTypeOrder = ['Lure Encounters', 'Rares', 'Grass Hordes', 'Water Hordes', 'Grass Encounters', 'Water Encounters', 'Fishing Encounters', 'Headbutt', 'Special']
            
            Object.entries(generationData).forEach(([gen, speciesGroups]) => {
              const flatPokemon = speciesGroups.flat()
              const seenPokemon = new Set()
              
              flatPokemon.forEach(pokemon => {
                const lowerName = pokemon.toLowerCase()
                const normalized = normalizePokemonName(pokemon)
                const lookupName = nameAliasMap[normalized] || normalized
                const locationEntry = locationIndex.get(lookupName) || { locationText: '', raritySet: new Set() }
                const pokemonTier = tierLookup[normalized] || ''
                const pokemonEggGroups = eggGroupIndex.get(lookupName) || []
                const pokemonDetails = pokemonData[lookupName] || {}
                
                if (seenPokemon.has(lowerName)) return
                seenPokemon.add(lowerName)

                if (synergyDataToggle) {
                  const isLegendaryOrMythical = pokemonDetails.is_legendary || pokemonDetails.is_mythical
                  if (isLegendaryOrMythical) return
                }

                const matchingEncounters = getFilteredEncountersForPokemon(pokemonDetails, locationSearch, selectedSeason)
                if (selectedSeason && matchingEncounters.length === 0) return

                const isComplete = globalShinies.has(normalized)
                if (hideComplete && isComplete) return
                if (searchTerm) {
                  const matchesSearch = lowerName.includes(searchTerm) || normalized.includes(searchTerm)
                  if (!matchesSearch) return
                }
                
                if (locationSearch.trim() && matchingEncounters.length === 0) return
                
                if (selectedRarities.length > 0) {
                  const filteredRaritySet = getRaritySetFromEncounters(matchingEncounters)
                  const matchesRarity = selectedRarities.some(value => filteredRaritySet.has(value))
                  if (!matchesRarity) return
                }
                if (selectedTiers.length > 0 && !selectedTiers.includes(pokemonTier)) return
                if (selectedEggGroups.length > 0) {
                  const matchesAllGroups = selectedEggGroups.every(group => {
                    if (group.toLowerCase() === 'legendary') {
                      return pokemonDetails.is_legendary || pokemonDetails.is_mythical
                    }
                    return pokemonEggGroups.includes(group)
                  })
                  if (!matchesAllGroups) return
                }
                if (selectedTypes.length > 0) {
                  const pokemonTypes = (pokemonDetails.types || []).map(normalizePokemonType)
                  const matchesType = selectedTypes.every(type => pokemonTypes.includes(type))
                  if (!matchesType) return
                }
                
                const filledMoves = movesToFilterBy.filter(m => m.trim())
                if (filledMoves.length > 0) {
                  const pokemonMovesRaw = pokemonDetails.moves || []
                  const pokemonMoveNames = pokemonMovesRaw.map(m => typeof m === 'string' ? m : m.name).filter(Boolean)
                  const matchesMove = filledMoves.every(moveFilter => 
                    pokemonMoveNames.some(pokemonMove => 
                      pokemonMove.toLowerCase().includes(moveFilter.toLowerCase())
                    )
                  )
                  if (!matchesMove) return
                }
                
                if (abilitySearch.trim()) {
                  const pokemonAbilitiesRaw = pokemonDetails.abilities || []
                  const pokemonAbilityNames = pokemonAbilitiesRaw.map(a => a.name).filter(Boolean)
                  const searchLower = abilitySearch.toLowerCase()
                  const matchesAbility = pokemonAbilityNames.some(pokemonAbility => 
                    pokemonAbility.toLowerCase().includes(searchLower)
                  )
                  if (!matchesAbility) return
                }
                
                if (!matchesStatSearch(pokemonDetails, shouldHideUnobtainable())) return

                const encounterTypes = getEncounterTypeForPokemon(normalized, locationSearch, selectedSeason)
                encounterTypes.forEach(type => {
                  let targetType = type
                  if (type === 'Grass Encounters' || type === 'Water Encounters') {
                    const tierMatch = pokemonTier.match(/Tier\s*(\d+)/)
                    const tierNumber = tierMatch ? parseInt(tierMatch[1], 10) : -1
                    if (tierNumber >= 0 && tierNumber <= 2) {
                      targetType = 'Rares'
                    }
                  }
                  
                  if (!encounterTypeMap[targetType]) {
                    encounterTypeMap[targetType] = []
                  }
                  const details = getEncounterDetailsForPokemon(normalized, locationSearch, type, selectedSeason)
                  encounterTypeMap[targetType].push({
                    name: pokemon,
                    rarities: details.rarities,
                    primaryRarity: details.primaryRarity,
                    grassTypes: details.grassTypes,
                    encounterRarityDisplay: details.encounterRarityDisplay,
                    dangerousWarnings: details.dangerousWarnings
                  })
                })
              })
            })

            const { routeName, regionName } = parseLocationSearch(locationSearch)
            const rotationState = getAlteringCaveRotationState()

            if (isAlteringCaveSearch(locationSearch)) {
              const activeCycle = alteringCaveData.cycles.find(cycle => cycle.cycle === rotationState.rotation) || alteringCaveData.cycles[0]
              const otherCycles = alteringCaveData.cycles.filter(cycle => cycle.cycle !== activeCycle.cycle)

              const pokemonMatchesFilters = (pokemon) => {
                const normalized = normalizePokemonName(pokemon.name)
                const lookupName = nameAliasMap[normalized] || normalized
                const details = pokemonData[lookupName] || {}
                const pokemonTier = tierLookup[normalized] || ''
                const pokemonEggGroups = eggGroupIndex.get(lookupName) || []

                if (synergyDataToggle && (details.is_legendary || details.is_mythical)) return false

                if (!pokemonSpawnsInSelectedSeason(details, selectedSeason)) return false

                const lowerName = pokemon.name.toLowerCase()
                const isComplete = globalShinies.has(normalized)
                if (hideComplete && isComplete) return false

                if (searchTerm) {
                  const matchesSearch = lowerName.includes(searchTerm) || normalized.includes(searchTerm)
                  if (!matchesSearch) return false
                }

                if (selectedRarities.length > 0) {
                  const rarityKeys = new Set()
                  if (pokemon.repelTrickRarity) rarityKeys.add(formatRarityKey(pokemon.repelTrickRarity))
                  rarityKeys.add('singles')
                  const matchesRarity = selectedRarities.some(value => rarityKeys.has(value))
                  if (!matchesRarity) return false
                }

                if (selectedTiers.length > 0 && !selectedTiers.includes(pokemonTier)) return false

                if (selectedEggGroups.length > 0) {
                  const matchesGroups = eggGroupMatchMode === 'both'
                    ? selectedEggGroups.every(group => {
                        if (group.toLowerCase() === 'legendary') return details.is_legendary || details.is_mythical
                        return pokemonEggGroups.includes(group)
                      })
                    : selectedEggGroups.some(group => {
                        if (group.toLowerCase() === 'legendary') return details.is_legendary || details.is_mythical
                        return pokemonEggGroups.includes(group)
                      })
                  if (!matchesGroups) return false
                }

                if (selectedTypes.length > 0) {
                  const pokemonTypes = (details.types || []).map(normalizePokemonType)
                  const matchesType = selectedTypes.every(type => pokemonTypes.includes(type))
                  if (!matchesType) return false
                }

                const filledMoves = movesToFilterBy.filter(m => m.trim())
                if (filledMoves.length > 0) {
                  const pokemonMovesRaw = details.moves || []
                  const pokemonMoveNames = pokemonMovesRaw.map(m => typeof m === 'string' ? m : m.name).filter(Boolean)
                  const matchesMove = filledMoves.every(moveFilter =>
                    pokemonMoveNames.some(pokemonMove =>
                      pokemonMove.toLowerCase().includes(moveFilter.toLowerCase())
                    )
                  )
                  if (!matchesMove) return false
                }

                if (abilitySearch.trim()) {
                  const pokemonAbilitiesRaw = details.abilities || []
                  const pokemonAbilityNames = pokemonAbilitiesRaw.map(a => a.name).filter(Boolean)
                  const searchLower = abilitySearch.toLowerCase()
                  const matchesAbility = pokemonAbilityNames.some(ability =>
                    ability.toLowerCase().includes(searchLower)
                  )
                  if (!matchesAbility) return false
                }

                return matchesStatSearch(details, shouldHideUnobtainable())
              }

              const renderAlteringPokemon = (pokemon, cycleNumber, idx) => {
                const normalized = normalizePokemonName(pokemon.name)
                const lowerName = pokemon.name.toLowerCase()
                const isComplete = globalShinies.has(normalized)
                const moveWarning = getAlteringCaveMoveWarning(pokemon.name)

                return (
                  <div key={`${cycleNumber}-${pokemon.name}-${idx}`} className={`${styles.locationPokemonItem} ${styles.alteringCavePokemonItem}`}>
                    {moveWarning && <span className={styles.alteringCaveMoveWarning}>{moveWarning}</span>}
                    <span className={styles.alteringCaveRateBadge}>{pokemon.rate}%</span>
                    <div
                      className={styles.pokemonContainer}
                      onClick={() => navigate(`/pokemon/${getBasePokemonName(pokemon.name).toLowerCase()}/`)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          navigate(`/pokemon/${getBasePokemonName(pokemon.name).toLowerCase()}/`)
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <img
                        src={API.pokemonSprite(normalized)}
                        alt={pokemon.name}
                        className={`${styles.pokemon} ${
                          synergyDataToggle
                            ? (isComplete ? styles.complete : styles.incomplete)
                            : styles.complete
                        }`}
                        width="50"
                        height="50"
                        loading="lazy"
                        onError={onGifError(normalized)}
                      />
                    </div>
                    <div className={styles.alteringCavePokemonMeta}>
                      <strong>{pokemon.name}</strong>
                      <span>Lvl {pokemon.levelRange[0]}-{pokemon.levelRange[1]}</span>
                      {pokemon.repelTrickRarity && <span>{pokemon.repelTrickRarity} repel</span>}
                    </div>
                  </div>
                )
              }

              const renderCycle = (cycle, isCurrent = false) => {
                const visiblePokemon = cycle.pokemon
                  .filter(pokemonMatchesFilters)
                  .sort((a, b) => b.rate - a.rate || a.name.localeCompare(b.name))
                if (visiblePokemon.length === 0) return null

                return (
                  <div key={`altering-${cycle.cycle}`} className={`${styles.generationSection} ${isCurrent ? styles.alteringCaveCurrentSection : ''}`}>
                    <div className={styles.alteringCaveSectionHeader}>
                      <h2 className={styles.generationTitle}>{isCurrent ? `Current Rotation ${cycle.cycle}` : `Rotation ${cycle.cycle}`}</h2>
                      <p>
                        {cycle.repelTrick ? `Repel Trick: Lvl ${cycle.repelLevel}` : t('pokedex.noRepelTrickRoute')}
                      </p>
                    </div>
                    <div className={styles.locationGrid}>
                      {visiblePokemon.map((pokemon, idx) => renderAlteringPokemon(pokemon, cycle.cycle, idx))}
                    </div>
                  </div>
                )
              }

              return [
                <div key="altering-header" className={styles.alteringCaveHeader}>
                  <div>
                    <h1>Altering Cave</h1>
                    <p>{t('pokedex.currentRotation')}</p>
                  </div>
                  <div className={styles.alteringCaveTimer}>
                    <span>{t('pokedex.nextRotationIn')}</span>
                    <strong>{formatRotationDuration(rotationState.msUntilSwap)}</strong>
                  </div>
                </div>,
                renderCycle(activeCycle, true),
                <div key="altering-rest-header" className={styles.alteringCaveRestHeader}>
                  {t('pokedex.restOfRotations')}
                </div>,
                ...otherCycles.map(cycle => renderCycle(cycle)).filter(Boolean)
              ]
            }

            return [
              <div key="route-header" style={{ marginBottom: '20px', paddingBottom: '12px', borderBottom: '2px solid rgba(102, 126, 234, 0.5)' }}>
                <h1 style={{ fontSize: '1.5rem', color: '#ea66cd', margin: '0 0 4px 0' }}>{routeName}</h1>
                <p style={{ fontSize: '0.9rem', color: 'rgba(255, 255, 255, 0.6)', margin: '0' }}>{regionName}</p>
                <div className={styles.routeSeasonPicker}>
                  {['All', 'Spring', 'Summer', 'Autumn', 'Winter'].map(season => (
                    <button
                      key={season}
                      type="button"
                      data-season={season.toLowerCase()}
                      className={`${styles.routeSeasonButton} ${(season === 'All' ? selectedSeason === '' : selectedSeason === season) ? styles.routeSeasonButtonActive : ''}`}
                      onClick={() => setSelectedSeason(season === 'All' ? '' : season)}
                      aria-pressed={season === 'All' ? selectedSeason === '' : selectedSeason === season}
                    >
                      {season}
                    </button>
                  ))}
                </div>
              </div>,
              ...encounterTypeOrder
                .filter(type => encounterTypeMap[type] && encounterTypeMap[type].length > 0)
                .map(type => {
                  let pokemonList = encounterTypeMap[type]
                if (type === 'Singles' || type === 'Rares' || type === 'Grass Encounters' || type === 'Water Encounters') {
                  const rarityOrder = ['very common', 'common', 'uncommon', 'rare', 'very rare']
                  pokemonList = [...pokemonList].sort((a, b) => {
                    const aRarity = (a.primaryRarity || '').toLowerCase()
                    const bRarity = (b.primaryRarity || '').toLowerCase()
                    const aIdx = rarityOrder.indexOf(aRarity)
                    const bIdx = rarityOrder.indexOf(bRarity)
                    return aIdx - bIdx
                  })
                }

                return (
                <div key={type} className={styles.generationSection}>
                  <div style={{ marginBottom: '8px' }}>
                    <h2 className={styles.generationTitle}>{type}</h2>
                    <p style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.6)', margin: '4px 0 0 0' }}>
                      {getEncounterTypeDesc(type)}
                    </p>
                  </div>
                  <div className={styles.locationGrid}>
                    {pokemonList.map((pokemonData, idx) => {
                              const pokemon = pokemonData.name
                              const normalized = normalizePokemonName(pokemon)
                              const lowerName = pokemon.toLowerCase()
                              const isComplete = globalShinies.has(normalized)

                              const showRarityInfo = type === 'Singles' || type === 'Rares'
                              const primaryRarity = pokemonData.rarities && pokemonData.rarities[0]
                              const hasMultipleGrassTypes = pokemonData.grassTypes && pokemonData.grassTypes.length > 1
                              const dangerousWarnings = pokemonData.dangerousWarnings || []
                              const dangerousWarningTitle = formatDangerousPokemonWarningTitle(dangerousWarnings)

                              return (
                                <div
                                  key={`${type}-${pokemon}-${idx}`}
                                  className={styles.locationPokemonItem}
                                  style={{ position: 'relative', display: 'inline-block' }}
                                >
                                  {dangerousWarnings.length > 0 && (
                                    <span className={styles.dangerousPokemonBadge}>
                                      {dangerousWarnings.length === 1 ? dangerousWarnings[0].name : `${dangerousWarnings.length} Warnings`}
                                    </span>
                                  )}

                                  {hasMultipleGrassTypes && (
                                    <div style={{
                                      position: 'absolute',
                                      top: '-2px',
                                      left: '50%',
                                      transform: 'translateX(-50%)',
                                      width: '1px',
                                      height: '54px',
                                      background: 'linear-gradient(to bottom, rgba(255,255,255,0.3), rgba(255,255,255,0.3))',
                                      zIndex: 0
                                    }} />
                                  )}

                                  {(pokemonData.grassTypes && pokemonData.grassTypes.length > 0 || (showRarityInfo && primaryRarity)) && (
                                    <div style={{
                                      position: 'absolute',
                                      top: '100%',
                                      marginTop: '4px',
                                      left: '50%',
                                      transform: 'translateX(-50%)',
                                      whiteSpace: 'nowrap',
                                      fontSize: '0.78rem',
                                      color: 'rgba(255, 255, 255, 0.8)',
                                      textAlign: 'center',
                                      width: '75px',
                                      paddingLeft: '4px',
                                      paddingRight: '4px'
                                    }}>
                                      {showRarityInfo && primaryRarity && (
                                        <div style={{
                                          color: getRarityColor(primaryRarity),
                                          fontWeight: 'bold',
                                          fontSize: '0.78rem'
                                        }}>
                                          {primaryRarity.replace(/\b\w/g, l => l.toUpperCase())}
                                        </div>
                                      )}
                                      {(pokemonData.grassTypes || []).map((grassType, gIdx) => {
                                        let color = '#90EE90'
                                        let fontSize = '0.78rem'

                                        if (grassType === 'Dark Grass') color = '#FFB6C1'
                                        else if (grassType === 'Both Grass') { color = '#87CEEB'; fontSize = '0.85rem' }
                                        else if (grassType === 'Pheno') color = '#DDA0DD'
                                        else if (grassType === 'Water') color = '#4DA6FF'
                                        else if (grassType === 'Super Rod') color = '#FF8C00'
                                        else if (grassType === 'Good Rod') color = '#20B2AA'
                                        else if (grassType === 'Old Rod') color = '#D3D3D3'
                                        else if (grassType === 'Headbutt') color = '#FFB347'
                                        else if (grassType === 'Rock Smash') color = '#C0C0C0'

                                        return (
                                          <div key={gIdx} style={{
                                            color,
                                            fontWeight: 'bold',
                                            fontSize
                                          }}>
                                            {grassType}
                                          </div>
                                        )
                                      })}
                                    </div>
                                  )}

                                  {pokemonData.encounterRarityDisplay && (
                                    <div className={styles.encounterOddsBadge}>
                                      {pokemonData.encounterRarityDisplay}
                                    </div>
                                  )}

                                  <div
                                    className={styles.pokemonContainer}
                                    onClick={() => navigate(`/pokemon/${getBasePokemonName(pokemon).toLowerCase()}/`)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        navigate(`/pokemon/${getBasePokemonName(pokemon).toLowerCase()}/`)
                                      }
                                    }}
                                    style={{ cursor: 'pointer' }}
                                  >
                                    <img
                                      src={API.pokemonSprite(normalized)}
                                      alt={pokemon}
                                      className={`${styles.pokemon} ${
                                        synergyDataToggle
                                          ? (isComplete ? styles.complete : styles.incomplete)
                                          : styles.complete
                                      }`}
                                      width="50"
                                      height="50"
                                      loading="lazy"
                                      onError={onGifError(normalized)}
                                      data-dangerous-warning={dangerousWarningTitle}
                                      style={{ position: 'relative', zIndex: 1 }}
                                    />
                                  </div>

                                  {pokemonData.grassTypes && pokemonData.grassTypes.some(gt => gt.includes('Rod')) && (
                                    (() => {
                                      const rodType = pokemonData.grassTypes.find(gt => gt.includes('Rod'))
                                      const rodImageMap = {
                                        'Super Rod': 'super_rod.png',
                                        'Good Rod': 'good_rod.png',
                                        'Old Rod': 'old_rod.png'
                                      }
                                      const imageName = rodImageMap[rodType]
                                      return imageName ? (
                                        <img
                                          src={`/images/${imageName}`}
                                          alt={rodType}
                                          style={{
                                            position: 'absolute',
                                            bottom: '0',
                                            right: '0',
                                            width: '24px',
                                            height: '24px',
                                            objectFit: 'contain',
                                            zIndex: 3,
                                            backgroundColor: 'rgba(0,0,0,0.3)',
                                            borderRadius: '2px',
                                            padding: '2px'
                                          }}
                                          onError={(e) => { e.target.style.display = 'none' }}
                                        />
                                      ) : null
                                    })()
                                  )}
                                </div>
                              )
                            })}
                  </div>
                </div>
              )
              })
            ]
          })()
        ) : (
          Object.entries(generationData).map(([gen, speciesGroups]) => {
            const speciesCompleteSet = new Set()
            if (mode === 'shiny') {
              speciesGroups.forEach(group => {
                if (group.some(p => globalShinies.has(normalizePokemonName(p)))) {
                  group.forEach(p => speciesCompleteSet.add(normalizePokemonName(p)))
                }
              })
            }

            const flatPokemon = speciesGroups.flat()
            const seenPokemon = new Set()
            const visiblePokemon = flatPokemon.filter(pokemon => {
              const lowerName = pokemon.toLowerCase()
              const normalized = normalizePokemonName(pokemon)
              const lookupName = nameAliasMap[normalized] || normalized
              const locationEntry = locationIndex.get(lookupName) || { locationText: '', raritySet: new Set() }
              const pokemonTier = tierLookup[normalized] || ''
              const pokemonEggGroups = eggGroupIndex.get(lookupName) || []
              const pokemonDetails = pokemonData[lookupName] || {}
              
              const movesArray = pokemonDetails.moves || []
              const movesList = movesArray
                .map(m => {
                  if (typeof m === 'string') return m.toLowerCase()
                  if (m.move && typeof m.move === 'string') return m.move.toLowerCase()
                  if (m.name && typeof m.name === 'string') return m.name.toLowerCase()
                  return ''
                })
                .filter(m => m)
                .join(' ')
              
              if (seenPokemon.has(lowerName)) return false
              seenPokemon.add(lowerName)

              if (synergyDataToggle) {
                const isLegendaryOrMythical = pokemonDetails.is_legendary || pokemonDetails.is_mythical
                if (isLegendaryOrMythical) return false
              }

              const matchingEncounters = getFilteredEncountersForPokemon(pokemonDetails, locationSearch, selectedSeason)
              if (selectedSeason && matchingEncounters.length === 0) return false

              const isComplete = mode === 'shiny' ? speciesCompleteSet.has(normalized) : globalShinies.has(normalized)
              if (hideComplete && isComplete) return false
              if (searchTerm) {
                const matchesSearch =
                  lowerName.includes(searchTerm)
                  || normalized.includes(searchTerm)
                if (!matchesSearch) return false
              }
              if (filterAlpha && pokemonDetails.alpha !== 'yes') return false
              if (selectedRarities.length > 0) {
                const filteredRaritySet = getRaritySetFromEncounters(matchingEncounters)
                const matchesRarity = selectedRarities.some(value => filteredRaritySet.has(value))
                if (!matchesRarity) return false
              }
              if (selectedTiers.length > 0 && !selectedTiers.includes(pokemonTier)) return false
              if (selectedEggGroups.length > 0) {
                if (eggGroupMatchMode === 'both') {
                  const matchesAllGroups = selectedEggGroups.every(group => {
                    if (group.toLowerCase() === 'legendary') {
                      return pokemonDetails.is_legendary || pokemonDetails.is_mythical
                    }
                    return pokemonEggGroups.includes(group)
                  })
                  if (!matchesAllGroups) return false
                } else {
                  const matchesAnyGroup = selectedEggGroups.some(group => {
                    if (group.toLowerCase() === 'legendary') {
                      return pokemonDetails.is_legendary || pokemonDetails.is_mythical
                    }
                    return pokemonEggGroups.includes(group)
                  })
                  if (!matchesAnyGroup) return false
                }
              }
              if (selectedTypes.length > 0) {
                const pokemonTypes = (pokemonDetails.types || []).map(normalizePokemonType)
                const matchesType = selectedTypes.every(type => pokemonTypes.includes(type))
                if (!matchesType) return false
              }
              const filledMoves = movesToFilterBy.filter(m => m.trim())
              if (filledMoves.length > 0) {
                const pokemonMovesRaw = pokemonDetails.moves || []
                const pokemonMoveNames = pokemonMovesRaw.map(m => typeof m === 'string' ? m : m.name).filter(Boolean)
                const matchesMove = filledMoves.every(moveFilter => 
                  pokemonMoveNames.some(pokemonMove => 
                    pokemonMove.toLowerCase().includes(moveFilter.toLowerCase())
                  )
                )
                if (!matchesMove) return false
              }
              if (abilitySearch.trim()) {
                const pokemonAbilitiesRaw = pokemonDetails.abilities || []
                const pokemonAbilityNames = pokemonAbilitiesRaw.map(a => a.name).filter(Boolean)
                const searchLower = abilitySearch.toLowerCase()
                const matchesAbility = pokemonAbilityNames.some(pokemonAbility => 
                  pokemonAbility.toLowerCase().includes(searchLower)
                )
                if (!matchesAbility) return false
              }
              if (!matchesStatSearch(pokemonDetails, shouldHideUnobtainable())) return false
              return true
            })

            if (visiblePokemon.length === 0) return null

            return (
            <div key={gen} className={styles.generationSection}>
            <h2 className={styles.generationTitle}>{gen}</h2>
            <div className={styles.grid}>
                {visiblePokemon.map((pokemon, idx) => {
                  const normalized = normalizePokemonName(pokemon)
                  const lowerName = pokemon.toLowerCase()

                  const isComplete =
                    mode === 'shiny'
                      ? speciesCompleteSet.has(normalized)
                      : globalShinies.has(normalized)

                  return (
                    <div 
                      key={`${gen}-${pokemon}-${idx}`} 
                      className={styles.pokemonContainer}
                      onClick={() => navigate(`/pokemon/${getBasePokemonName(pokemon).toLowerCase()}/`)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          navigate(`/pokemon/${getBasePokemonName(pokemon).toLowerCase()}/`)
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <img
                        src={API.pokemonSprite(normalized)}
                        alt={pokemon}
                        className={`${styles.pokemon} ${
                          synergyDataToggle
                            ? (isComplete ? styles.complete : styles.incomplete)
                            : styles.complete
                        }`}
                        loading="lazy"
                        onError={onGifError(normalized)}
                      />
                    </div>
                  )
                })}
            </div>
          </div>
            )
          })
        )}
      </div>

      {hoverInfo && (
        <div
          ref={infoBoxRef}
          className={styles.infoBox}
          style={{ left: hoverPos.x, top: hoverPos.y }}
        >
          {hoverInfo}
        </div>
      )}

      {renderClientPokemonIndex && <PokemonIndex />}
    </div>
  )
}
