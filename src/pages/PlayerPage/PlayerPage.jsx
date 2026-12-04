import { useEffect, useMemo } from 'react'
import { useParams, useLocation } from 'react-router-dom'
import { useDatabase } from '../../hooks/useDatabase'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { useTrophies } from '../../hooks/useTrophies'
import { useStreamers } from '../../hooks/useStreamers'
import ShinyItem from '../../components/ShinyItem/ShinyItem'
import TrophyShelf from '../../components/TrophyShelf/TrophyShelf'
import StatisticsSection from '../../components/StatisticsSection/StatisticsSection'
import BackButton from '../../components/BackButton/BackButton'
import { getPlayerRole, getRoleStyle } from '../../config/playerRoles'
import styles from './PlayerPage.module.css'
import { getLocalPokemonGif } from '../../utils/pokemon'
import { getPlayerRanks } from '../../utils/playerStatistics'
import { useTranslation } from 'react-i18next'


export default function PlayerPage() {
    const { t } = useTranslation()
    // Redirect to correct case-sensitive URL if needed
  const { playerName } = useParams()
  const location = useLocation()
  const { data, isLoading } = useDatabase()
  const { data: trophiesData } = useTrophies()
  const { data: streamersData } = useStreamers()

  const { realKey, playerData } = useMemo(() => {
    if (!data || !playerName) return { realKey: null, playerData: null }
    const key = Object.keys(data).find(
      k => k.toLowerCase() === playerName.toLowerCase()
    )
    return { realKey: key || null, playerData: key ? data[key] : null }
  }, [data, playerName])




  // --- Page-specific body class ---
  useEffect(() => {
    document.body.classList.add('player-page-active')
    return () => document.body.classList.remove('player-page-active')
  }, [])

  const breadcrumbs = realKey ? [
    { name: t('navigation.home'), url: '/' },
    { name: t('navigation.shinyShowcase'), url: '/shiny-showcase/' },
    { name: realKey, url: `/player/${encodeURIComponent(realKey)}/` }
  ] : null;

  // --- Safe defaults ---
  const safeRealKey = realKey || playerName
  const role = getPlayerRole(safeRealKey)

  const safeShinies = Object.entries(playerData?.shinies || {})

  const safeFavourites = safeShinies.filter(
    ([, s]) => s.Favourite?.toLowerCase() === 'yes'
  )

  const safeNormalShinies = safeShinies.filter(
    ([, s]) => s.Favourite?.toLowerCase() !== 'yes'
  )
  const playerRanks = useMemo(() => {
    if (!data || !safeRealKey) return null
    return getPlayerRanks(data, safeRealKey)
  }, [data, safeRealKey])

  const firstFavouriteShiny = safeFavourites[0]?.[1]
  const firstNormalShiny = safeShinies[0]?.[1]

  const ogImage =
    (firstFavouriteShiny && getLocalPokemonGif(firstFavouriteShiny.Pokemon)) ||
    (firstNormalShiny && getLocalPokemonGif(firstNormalShiny.Pokemon)) ||
    'https://synergymmo.com/images/openGraph.jpg'

  const canonicalPlayerPath = `/player/${encodeURIComponent(realKey || playerName || '')}/`
  const notFound = !isLoading && data && !realKey

  useDocumentHead({
    title: realKey ? `${realKey}'s Shiny Collection | Team Synergy PokeMMO` : 'Player Shinies | Team Synergy - PokeMMO',
    description: realKey
      ? `Browse ${realKey}'s shiny Pokémon collection in PokeMMO. View caught shinies, collections, and stats for Team Synergy member.`
      : 'Explore player shiny collections in Team Synergy PokeMMO.',
    canonicalPath: canonicalPlayerPath,
    breadcrumbs: breadcrumbs,
    ogImage,
    robots: notFound ? 'noindex, follow' : undefined,
  })

  // --- Back button logic ---
  const fromPage = location.state?.from
  const backTo = fromPage === 'shotm' ? '/shotm' : fromPage === 'shiny-war-2025' ? '/shiny-war-2025' : fromPage === 'pokemon' ? -1 : '/shiny-showcase'
  const backLabel = fromPage === 'shotm'
    ? `← ${t('common.back')} to ${t('navigation.shotm')}`
    : fromPage === 'shiny-war-2025'
      ? `← ${t('common.back')} to ${t('navigation.officialShinyWars2025')}`
      : fromPage === 'pokemon'
        ? `← ${t('common.back')} to ${t('common.pokemon')}`
        : `← ${t('common.back')} to ${t('navigation.shinyShowcase')}`

  // --- Find streamer info ---
    const streamerInfo = useMemo(() => {
      if (!streamersData || !safeRealKey) return null
      const lowerKey = safeRealKey.toLowerCase()
      const allStreamers = [...streamersData.live, ...streamersData.offline]
      return allStreamers.find(
        s => s.pokeName?.toLowerCase() === lowerKey
      ) || null
    }, [streamersData, safeRealKey])

  const isLive = useMemo(() => {
    if (!streamersData || !safeRealKey) return false
    const lowerKey = safeRealKey.toLowerCase()
    return streamersData.live.some(
      s => s.pokeName?.toLowerCase() === lowerKey
    )
  }, [streamersData, safeRealKey])


  // --- Calculate average encounters per shiny ---
  const encountersData = useMemo(() => {
    if (!playerData || safeShinies.length === 0) return null

    const shiniesWithEncounters = safeShinies.filter(
      ([, s]) => typeof s.encounter_count === 'number' && s.encounter_count > 0
    )

    const countWithEncounters = shiniesWithEncounters.length
    const totalShinies = safeShinies.length
    const percentageWithEncounters = (countWithEncounters / totalShinies) * 100

    // Only show if 50% or more have encounter data
    if (percentageWithEncounters < 50) return null

    const totalEncounters = shiniesWithEncounters.reduce(
      (sum, [, s]) => sum + s.encounter_count,
      0
    )

    const averageEncounters = Math.round(totalEncounters / countWithEncounters)

    return {
      average: averageEncounters,
      count: countWithEncounters,
      total: totalShinies,
      percentage: Math.round(percentageWithEncounters),
    }
  }, [playerData, safeShinies])

  // --- Check if should show statistics section and which parts ---
  const { showStatisticsSection, sectionFlags } = useMemo(() => {
    if (!playerData || safeShinies.length === 0) return { showStatisticsSection: false, sectionFlags: {} }

    // Check encounter data: need 50% or more with encounter_count > 0
    const shiniesWithEncounters = safeShinies.filter(
      ([, s]) => typeof s.encounter_count === 'number' && s.encounter_count > 0
    )
    const encounterPercentage = (shiniesWithEncounters.length / safeShinies.length) * 100

    // Check location data: need 50% or more with location
    const shiniesWithLocation = safeShinies.filter(
      ([, s]) => s.location && typeof s.location === 'string' && s.location.trim() !== ''
    )
    const locationPercentage = (shiniesWithLocation.length / safeShinies.length) * 100

    // Check method data: need 50% or more with encounter_method
    const shiniesWithMethod = safeShinies.filter(
      ([, s]) => s.encounter_method && typeof s.encounter_method === 'string' && s.encounter_method.trim() !== ''
    )
    const methodPercentage = (shiniesWithMethod.length / safeShinies.length) * 100

    const flags = {
      showEncounterSections: encounterPercentage >= 50,
      showLocationSections: locationPercentage >= 50,
      showMethodSections: methodPercentage >= 50,
    }

    // Show statistics if any of the sections can be displayed
    const canShow = flags.showEncounterSections || flags.showLocationSections || flags.showMethodSections

    return { showStatisticsSection: canShow, sectionFlags: flags }
  }, [playerData, safeShinies])

  const parentDomain = typeof window !== 'undefined' ? window.location.hostname : 'synergymmo.com'

  // --- Loading / not found ---
  if (isLoading) return <div className="message">{t('common.loading')}</div>

  if (!playerData) {
    return (
      <h2 style={{ color: 'white', textAlign: 'center' }}>
        {t('playerPage.playerNotFound', { name: playerName })}
      </h2>
    )
  }

  // --- Twitch section ---
  const renderTwitchSection = () => {
    if (!streamerInfo) return null

    // LIVE EMBED
    if (isLive) {
      return (
        <div className={styles.twitchSection}>
          <h2>🔴 {t('playerPage.liveOnTwitch')}</h2>

          <div className={styles.twitchWrapper}>
            <iframe
              src={`https://player.twitch.tv/?channel=${streamerInfo.twitch_username.toLowerCase()}&parent=${parentDomain}`}
              allowFullScreen
              loading="lazy"
              className={styles.twitchIframe}
            />
          </div>
        </div>


      )
    }

    // OFFLINE CARD
    return (
      <div className={styles.streamerSection}>
        <h2>📺 {t('playerPage.streamer')}</h2>

        <a
          href={`https://www.twitch.tv/${streamerInfo.twitch_username.toLowerCase()}`}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.streamerCardLink}
        >
          <div className={styles.streamerCard}>
            <img
              src={streamerInfo.profile_image_url}
              alt={streamerInfo.twitch_username}
              className={styles.streamerProfile}
            />
            <p className={styles.streamerName}>
              {streamerInfo.twitch_username}
            </p>
          </div>
        </a>
      </div>
    )
  }

  // --- Render ---
  return (
    <div className={styles.playerPage}>
      <BackButton to={backTo} label={backLabel} />
      
      <h1>
        {t('playerPage.shinyCollection', { name: safeRealKey })}
        {role && (
          <span
            className={styles.roleBadge}
            style={getRoleStyle(role)}
            aria-label={`Role: ${role.name}`}
            tabIndex={0}
          >
            {role.icon}
            <span className={styles.roleTooltip} role="tooltip">{role.name}</span>
          </span>
        )}
      </h1>
      <p>{t('playerPage.totalShinies')} {playerData.shiny_count ?? 0}</p>

      {safeFavourites.length > 0 && (
        <div className={styles.favouriteList}>
          <h2 className={styles.favouritesHeader}>{t('playerPage.myFavourites')}</h2>
          <div className={styles.favouriteGrid}>
            {safeFavourites.map(([id, s]) => (
              <div key={id} className={styles.bigShinyWrapper}>
                <ShinyItem shiny={s} userName={safeRealKey} localizeDates={false} mobileInteractive={true} />
              </div>
            ))}
          </div>
        </div>
      )}

      {safeNormalShinies.length > 0 && (
        <div className={styles.shinyList}>
          {safeNormalShinies.map(([id, s]) => (
            <ShinyItem key={id} shiny={s} userName={safeRealKey} localizeDates={false} mobileInteractive={true} />
          ))}
        </div>
      )}

      {playerRanks && (
        <div className={styles.rankSection}>
          <h2>📊 {t('playerPage.rankings')}</h2>

          <ul>
            {[
              { key: 'luckiest', label: t('playerPage.luckiest') },
              { key: 'unluckiest', label: t('playerPage.unluckiest') },
              { key: 'mostEncounters', label: t('playerPage.mostEncounters') },
              { key: 'highestDryStreak', label: t('playerPage.highestDryStreak') },
              { key: 'lowestEncounter', label: t('playerPage.lowestEncounterShinies') },
              { key: 'mostRares', label: t('playerPage.mostRareShinies') },
              { key: 'mostPhases', label: t('playerPage.mostPhases') },
              { key: 'mostInWeek', label: t('playerPage.mostShiniesInAWeek') },
              { key: 'mostSingleEncounters', label: t('playerPage.mostSingleEncounters') },
              { key: 'most5xHordes', label: t('playerPage.mostFiveXHordes') },
              { key: 'mostFishing', label: t('playerPage.mostFishingShinies') },
              { key: 'mostFossils', label: t('playerPage.mostFossilShinies') },
              { key: 'mostSwarm', label: t('playerPage.mostSwarmShinies') },
              { key: 'mostHeadbutt', label: t('playerPage.mostHeadbuttShinies') },
              { key: 'mostMysteriousBall', label: 'Most Mysterious Ball Shinies' },
              { key: 'mostSafariCatches', label: t('playerPage.mostSafariCatches') },
              { key: 'mostSafariFlees', label: t('playerPage.mostSafariFlees') },
              { key: 'mostBountiesClaimed', label: t('playerPage.mostBountiesClaimed') },
              { key: 'contributors', label: t('playerPage.contributors') },
              { key: 'mostTeamDexEntries', label: t('playerPage.mostTeamDexEntries') },
              { key: 'newLivingDexEntries', label: t('playerPage.newLivingDexEntries') },
              { key: 'highestWildIvShiny', label: t('playerPage.highestWildIvShiny') },
            ].map(({ key, label }) => {
              const rank = playerRanks[key]
              if (!rank) return null

              let rankClass = styles.rankItem

              if (rank === 1) rankClass = `${styles.rankItem} ${styles.rank1}`
              else if (rank === 2) rankClass = `${styles.rankItem} ${styles.rank2}`
              else if (rank === 3) rankClass = `${styles.rankItem} ${styles.rank3}`

              return (
                <li key={key} className={rankClass}>
                  <span className={styles.rankLabel}>{label}</span>
                  <span className={styles.rankValue}>#{rank}</span>
                </li>
              )
            })}


          </ul>
        </div>
      )}
      {showStatisticsSection && <StatisticsSection playerData={playerData} playerName={safeRealKey} sectionFlags={sectionFlags} />}
      
      {renderTwitchSection()}
      



      {trophiesData && (
        <TrophyShelf
          playerName={safeRealKey}
          trophies={trophiesData.trophies}
          trophyAssignments={trophiesData.trophyAssignments}
        />
      )}
    </div>
  )
}
