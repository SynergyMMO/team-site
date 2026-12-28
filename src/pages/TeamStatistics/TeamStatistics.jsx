import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { API } from '../../api/endpoints'
import { useDatabase } from '../../hooks/useDatabase'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { useTierData } from '../../hooks/useTierData'
import { getAssetUrl } from '../../utils/assets'
import { calculateShinyPoints } from '../../utils/points'
import {
  getStatisticsLeaderboards,
  getMostCommonPokemon,
  MINIMUM_STATS_REQUIREMENTS,
} from '../../utils/playerStatistics'
import styles from './TeamStatistics.module.css'

function formatPlayerName(name, data) {
  return Object.keys(data || {}).find((k) => k.toLowerCase() === String(name).toLowerCase()) || name
}

function formatPokemonName(name) {
  if (!name) return 'N/A'

  return String(name)
    .split(' ')
    .map((word) =>
      word
        .split('-')
        .map((part) => (part ? `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}` : part))
        .join('-')
    )
    .join(' ')
}

function formatCaughtDate(date) {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return null

  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function formatWeekRange(range) {
  if (!range) return null
  const firstDate = formatCaughtDate(range.firstDate)
  const lastDate = formatCaughtDate(range.lastDate)
  if (!firstDate || !lastDate) return null
  return `${firstDate} to ${lastDate} (${range.days} ${range.days === 1 ? 'day' : 'days'})`
}

const PLAYER_LEADERBOARD_SECTIONS = [
  {
    key: 'luckiest',
    titleKey: 'statistics.luckiest',
    subtitleKey: 'statistics.luckiestSubtitle',
    value: (entry) => `${entry.averageEncounter.toFixed(0)} avg encounters`,
  },
  {
    key: 'unluckiest',
    titleKey: 'statistics.unluckiest',
    subtitleKey: 'statistics.unlurkiestSubtitle',
    value: (entry) => `${entry.averageEncounter.toFixed(0)} avg encounters`,
  },
  {
    key: 'mostEncounters',
    titleKey: 'statistics.mostEncounters',
    subtitleKey: 'statistics.mostEncountersSubtitle',
    value: (entry) => `${entry.totalEncounters.toLocaleString()} encounters`,
  },
  {
    key: 'highestDryStreak',
    titleKey: 'statistics.highestDryStreak',
    subtitleKey: 'statistics.highestDryStreakSubtitle',
    value: (entry) => `${entry.maxEncounter.toLocaleString()} encounters`,
    extra: (entry) => `Pokemon: ${formatPokemonName(entry.maxEncounterPokemon)}`,
  },
  {
    key: 'leastEncounter',
    titleKey: 'statistics.lowestEncounter',
    subtitleKey: 'statistics.lowestEncounterSubtitle',
    value: (entry) => `${entry.minEncounter.toLocaleString()} encounters`,
    extra: (entry) => `Pokemon: ${formatPokemonName(entry.minEncounterPokemon)}`,
  },
  {
    key: 'mostRares',
    titleKey: 'statistics.mostRares',
    subtitleKey: 'statistics.mostRaresSubtitle',
    value: (entry) => `${entry.rareCount} rare shinies`,
    extra: (entry) => entry.rarePokemons?.length ? `Pokemon: ${entry.rarePokemons.map(formatPokemonName).join(', ')}` : null,
  },
  {
    key: 'mostPhases',
    titleKey: 'statistics.mostPhases',
    subtitleKey: 'statistics.mostPhasesSubtitle',
    value: (entry) => `${entry.phasesCount} shinies`,
    extra: (entry) => `${entry.topRoute || 'N/A'}`,
  },
  {
    key: 'mostInWeek',
    titleKey: 'statistics.mostInWeek',
    subtitleKey: 'statistics.mostInWeekSubtitle',
    value: (entry) => `${entry.mostInWeekCount} shinies`,
    extra: (entry) => {
      const range = formatWeekRange(entry.mostInWeekRange)
      const pokemon = entry.mostInWeekPokemons?.length
        ? `Pokemon: ${entry.mostInWeekPokemons.map(formatPokemonName).join(', ')}`
        : null
      return [pokemon, range].filter(Boolean).join(' | ')
    },
  },
  {
    key: 'mostSingleEncounters',
    titleKey: 'statistics.mostSingleEncounters',
    subtitleKey: 'statistics.mostSingleEncountersSubtitle',
    value: (entry) => `${entry.singleEncounterCount} singles`,
  },
  {
    key: 'most5xHordes',
    titleKey: 'statistics.most5xHordes',
    subtitleKey: 'statistics.most5xHordesSubtitle',
    value: (entry) => `${entry.horde5xCount} shinies`,
  },
  {
    key: 'mostFishingShinies',
    titleKey: 'statistics.mostFishing',
    subtitleKey: 'statistics.mostFishingSubtitle',
    value: (entry) => `${entry.fishingCount} shinies`,
  },
  {
    key: 'mostFossilShinies',
    titleKey: 'statistics.mostFossil',
    subtitleKey: 'statistics.mostFossilSubtitle',
    value: (entry) => `${entry.fossilCount} shinies`,
  },
  {
    key: 'mostSwarmShinies',
    titleKey: 'statistics.mostSwarm',
    subtitleKey: 'statistics.mostSwarmSubtitle',
    value: (entry) => `${entry.swarmCount} shinies`,
  },
  {    
    key: 'mostHeadbuttShinies',
    titleKey: 'statistics.mostHeadbutt',
    subtitleKey: 'statistics.mostHeadbuttSubtitle',
    value: (entry) => `${entry.headbuttCount} shinies`,
  },
  {
    key: 'mostMysteriousBallShinies',
    titleKey: 'statistics.mostMysteriousBall',
    subtitleKey: 'statistics.mostMysteriousBallSubtitle',
    value: (entry) => `${entry.mysteriousBallCount} shinies`,
  },
  {
    key: 'mostSafariCatches',
    titleKey: 'statistics.mostSafariCatches',
    subtitleKey: 'statistics.mostSafariCatchesSubtitle',
    value: (entry) => `${entry.safariCatchCount} catches`,
  },
  {
    key: 'mostSafariFlees',
    titleKey: 'statistics.mostSafariFlees',
    subtitleKey: 'statistics.mostSafariFleesSubtitle',
    value: (entry) => `${entry.safariFleeCount} safari flees`,
  },
  {
    key: 'mostBountiesClaimed',
    titleKey: 'statistics.mostBountiesClaimed',
    subtitleKey: 'statistics.mostBountiesClaimedSubtitle',
    value: (entry) => `${entry.bountyClaimCount} claimed`,
  },
  {
    key: 'contributors',
    titleKey: 'statistics.contributors',
    subtitleKey: 'statistics.contributorsSubtitle',
    value: (entry) => `${entry.contributorCount} hosted`,
  },
  {
    key: 'mostTeamDexEntrys',
    titleKey: 'statistics.mostTeamDex',
    subtitleKey: 'statistics.mostTeamDexSubtitle',
    value: (entry) => `${entry.teamDexEntryCount} dex entries`,
    extra: (entry) => entry.teamDexPokemon?.length
      ? `Pokemon: ${entry.teamDexPokemon.map(formatPokemonName).join(', ')}`
      : null,
  },
  {
    key: 'newLivingDexEntry',
    titleKey: 'statistics.newLivingDex',
    subtitleKey: 'statistics.newLivingDexSubtitle',
    value: (entry) => `${entry.newLivingDexEntryCount} entries`,
    extra: (entry) => entry.newLivingDexEntries?.length
      ? `Pokemon: ${entry.newLivingDexEntries.map(formatPokemonName).join(', ')}`
      : null,
  },
  {
    key: 'highestWildIvShiny',
    titleKey: 'statistics.highestWildIV',
    subtitleKey: 'statistics.highestWildIVSubtitle',
    value: (entry) => `IVs: ${entry.highestWildIvTotal}`,
    extra: (entry) => entry.highestWildIvPokemon
      ? `Pokemon: ${formatPokemonName(entry.highestWildIvPokemon)}${entry.highestWildIvSpread ? ` (${entry.highestWildIvSpread})` : ''}`
      : null,
  },
]

const ALL_TIME_TAB = {
  key: 'allTimePoints',
  titleKey: 'statistics.allTimePointLeaderboards',
  subtitleKey: 'statistics.allPlayersRankedByTotalPoints',
}

const MOST_COMMON_POKEMON_TAB = {
  key: 'mostCommonPokemon',
  titleKey: 'statistics.mostCommonPokemon',
  subtitleKey: 'statistics.topMostCommonCaughtShiny',
}

export default function TeamStatistics() {
  const { t } = useTranslation()
  const [activeIndexTab, setActiveIndexTab] = useState(ALL_TIME_TAB.key)
  const [searchQuery, setSearchQuery] = useState('')

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'Team Statistics', url: '/team-statistics' }
  ]

  useDocumentHead({
    title: 'Team Statistics - PokeMMO Leaderboards | Team Synergy',
    description: 'View Team Synergy player statistics, top 3 leaderboard categories, a full searchable statistics index, and top common shiny Pokemon.',
    canonicalPath: '/team-statistics/',
    breadcrumbs,
  })

  const { data, isLoading, error } = useDatabase()
  const { tierPoints, tierLookup } = useTierData()

  const { data: bountiesData = [] } = useQuery({
    queryKey: ['bounties'],
    queryFn: async () => {
      try {
        const res = await fetch(API.bounties)
        if (!res.ok) return []
        return res.json()
      } catch {
        return []
      }
    },
    staleTime: 10 * 60 * 1000,
  })

  const { data: eventsData = [] } = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      try {
        const res = await fetch(API.events)
        if (!res.ok) return []
        return res.json()
      } catch {
        return []
      }
    },
    staleTime: 10 * 60 * 1000,
  })

  const externalStatsData = useMemo(
    () => ({ bounties: bountiesData, events: eventsData }),
    [bountiesData, eventsData]
  )

  const playerLeaderboards = useMemo(
    () => getStatisticsLeaderboards(data, 3, externalStatsData),
    [data, externalStatsData]
  )


  const indexedLeaderboards = useMemo(() => {
    const totalPlayers = Object.keys(data || {}).length
    if (!totalPlayers) return null
    return getStatisticsLeaderboards(data, totalPlayers, externalStatsData)
  }, [data, externalStatsData])

  const commonPokemon = useMemo(
    () => getMostCommonPokemon(data, 25),
    [data]
  )

  const allTimeLeaderboard = useMemo(() => {
    if (!data) return []

    const allTime = {}
    Object.entries(data).forEach(([player, playerData]) => {

      allTime[player] = Object.values(playerData.shinies || {}).reduce(
        (acc, shiny) => acc + calculateShinyPoints(shiny, tierPoints, tierLookup),
        0
      )
    })

    return Object.entries(allTime)
      .sort((a, b) => b[1] - a[1])
      .filter(([, points]) => points > 0)
      .map(([player, points], index) => ({
        rank: index + 1,
        name: player,
        value: `${points.toLocaleString()} pts`,
        extra: null,
        isPlayer: true,
      }))
  }, [data, tierPoints, tierLookup])

  const indexTabs = useMemo(
    () => [ALL_TIME_TAB, ...PLAYER_LEADERBOARD_SECTIONS, MOST_COMMON_POKEMON_TAB],
    []
  )

  const activeCategory = useMemo(
    () => indexTabs.find((tab) => tab.key === activeIndexTab) || indexTabs[0],
    [activeIndexTab, indexTabs]
  )

  const activeIndexEntries = useMemo(() => {
    if (activeCategory.key === ALL_TIME_TAB.key) {
      return allTimeLeaderboard
    }

    if (activeCategory.key === MOST_COMMON_POKEMON_TAB.key) {
      return commonPokemon.map((entry, index) => ({
        rank: index + 1,
        name: formatPokemonName(entry.pokemon),
        value: `${entry.count.toLocaleString()} catches`,
        extra: null,
        isPlayer: false,
      }))
    }

    const entries = indexedLeaderboards?.[activeCategory.key] || []
    return entries.map((entry, index) => ({
      rank: index + 1,
      name: entry.name,
      value: activeCategory.value(entry),
      extra: activeCategory.extra?.(entry) || null,
      isPlayer: true,
    }))
  }, [activeCategory, allTimeLeaderboard, commonPokemon, indexedLeaderboards])

  const filteredIndexEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return activeIndexEntries
      .map((entry) => ({
        ...entry,
        canonical: entry.isPlayer ? formatPlayerName(entry.name, data) : entry.name,
      }))
      .filter((entry) => !query || entry.canonical.toLowerCase().includes(query))
  }, [activeIndexEntries, data, searchQuery])

  const searchPlaceholder = activeCategory.key === MOST_COMMON_POKEMON_TAB.key
    ? t('statistics.searchPokemon')
    : t('statistics.searchUsername')

  if (isLoading) return <div className="message">{t('app.loading')}</div>
  if (error) return <div className="message">Error loading team statistics</div>

  return (
    <div className={styles.page}>
      <h1>{t('navigation.teamStatistics')}</h1>
      <img src={getAssetUrl('images/pagebreak.png')} alt="Page Break" className="pagebreak" />

      <section className={styles.section}>
        <h2>{t('statistics.playerLeaderboards')}</h2>
        <p className={styles.requirements}>
          {t('statistics.minimumRequirements', {
            count: MINIMUM_STATS_REQUIREMENTS.totalEncounters.toLocaleString(),
            completeness: MINIMUM_STATS_REQUIREMENTS.dataCompleteness,
            shiny: MINIMUM_STATS_REQUIREMENTS.shinyCount
          })}
        </p>
        <div className={styles.grid}>
          {PLAYER_LEADERBOARD_SECTIONS.map((section) => (
            <article key={section.key} className={styles.card}>
              <h3>{t(section.titleKey)}</h3>
              <p className={styles.subtitle}>{t(section.subtitleKey)}</p>
              <ol className={styles.list}>
                {(playerLeaderboards?.[section.key] || []).map((entry, index) => {
                  const canonical = formatPlayerName(entry.name, data)
                  return (
                    <li key={`${section.key}-${canonical}`}>
                      <div className={styles.rowTop}>
                        <span className={styles.rank}>#{index + 1}</span>
                        <Link to={`/player/${canonical}/`} className={styles.playerLink}>
                          {canonical}
                        </Link>
                        <span className={styles.value}>{section.value(entry)}</span>
                      </div>
                      {section.extra?.(entry) && (
                        <div className={styles.extra}>{section.extra(entry)}</div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2>{t('statistics.statisticsIndex')}</h2>
        <div className={styles.tabs} role="tablist" aria-label="All statistics index categories">
          {indexTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeIndexTab === tab.key}
              className={`${styles.tabButton} ${activeIndexTab === tab.key ? styles.tabButtonActive : ''}`}
              onClick={() => setActiveIndexTab(tab.key)}
            >
              {t(tab.titleKey)}
            </button>
          ))}
        </div>
        <div className={styles.searchRow}>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={searchPlaceholder}
            className={styles.searchInput}
            aria-label={searchPlaceholder}
          />
        </div>
        <article key={activeCategory.key} className={styles.card}>
          <h3>{t(activeCategory.titleKey)}</h3>
          <p className={styles.subtitle}>{t(activeCategory.subtitleKey)}</p>
          <ol key={`${activeCategory.key}-list`} className={styles.list}>
            {filteredIndexEntries.map((entry) => (
              <li key={`${activeCategory.key}-${entry.rank}-${entry.canonical}`}>
                <div className={styles.rowTop}>
                  <span className={styles.rank}>#{entry.rank}</span>
                  {entry.isPlayer ? (
                    <Link to={`/player/${entry.canonical}/`} className={styles.playerLink}>
                      {entry.canonical}
                    </Link>
                  ) : (
                    <span>{entry.canonical}</span>
                  )}
                  <span className={styles.value}>{entry.value}</span>
                </div>
                {entry.extra && <div className={styles.extra}>{entry.extra}</div>}
              </li>
            ))}
          </ol>
          {!filteredIndexEntries.length && (
            <p className={styles.empty}>{t('statistics.noEntriesMatch')}</p>
          )}
        </article>
      </section>
    </div>
  )
}
