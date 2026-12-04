import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { getLocalPokemonGif } from '../../utils/pokemon'
import { getDangerousPokemonWarnings } from '../../utils/dangerousPokemonWarnings'
import { getTranslatedPokemonName } from '../../utils/translateData'
import pokemonData from '../../data/pokemmo_data/pokemon-data.json'
import { ENABLED_REGIONS, formatRate, getRouteEncounters, getRouteOverview, getSeasonRows, isRareTarget, ROUTES, SEASONS } from './routeData'
import styles from './RoamingLegendRoutes.module.css'

const SEASON_SYMBOLS = { Spring: '✳', Summer: '☀', Autumn: '✦', Winter: '❄' }
const WARNING_MESSAGE_KEYS = {
  'Self Destruct': 'selfDestruct',
  Explosion: 'selfDestruct',
  'Take Down': 'recoil',
  'Double Edge': 'recoil',
  'Brave Bird': 'recoil',
  'Flare Blitz': 'recoil',
  'Head Smash': 'recoil',
  'Wild Charge': 'recoil',
  'Wood Hammer': 'recoil',
  Submission: 'recoil',
  Sketch: 'sketch',
  Roar: 'runaway',
  Whirlwind: 'runaway',
  Curse: 'curse',
  'High Jump Kick': 'jumpKick',
  'Jump Kick': 'jumpKick',
  Outrage: 'confusion',
  Thrash: 'confusion',
  'Petal Dance': 'confusion',
  Teleport: 'teleport',
  Memento: 'memento',
  'Follow Me': 'redirect',
  'Final Gambit': 'finalGambit',
  'Ally Switch': 'allySwitch',
  Metronome: 'metronome',
  'Perish Song': 'perishSong',
  'Rage Powder': 'ragePowder',
  Trick: 'stealItem',
  Covet: 'stealItem',
  Switcharoo: 'stealItem',
  'Life Orb': 'lifeOrb',
}

function getWarningMessage(warning, t) {
  const key = WARNING_MESSAGE_KEYS[warning.name]
  return key ? t(`roamingLegendRoutes.warningMessages.${key}`) : warning.message
}

function formatItem(item) {
  const special = { twistedspoon: 'TwistedSpoon', silverpowder: 'SilverPowder' }
  return special[item] || item.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ')
}

function EncounterCard({ row, time }) {
  const { t, i18n } = useTranslation()
  const { pokemon, encounters } = row
  const name = getTranslatedPokemonName(pokemon.name, i18n.resolvedLanguage || i18n.language)
  const target = isRareTarget(pokemon)
  const first = encounters[0]
  const size = first.is_horde_5x ? 5 : first.is_horde_3x ? 3 : 1
  const method = t(`roamingLegendRoutes.encounterMethods.${first.type === 'Sweet Scent' ? 'sweetScent' : 'grass'}`)
  const descriptions = [...new Set(encounters.map(encounter => {
    const level = encounter.min_level === encounter.max_level
      ? encounter.min_level : `${encounter.min_level}–${encounter.max_level}`
    return `${t('roamingLegendRoutes.level')} ${level} · ${formatRate(encounter, time, t('roamingLegendRoutes.all'))}`
  }))]
  const warnings = getDangerousPokemonWarnings(pokemon, encounters)
  const warningMessage = warning => getWarningMessage(warning, t)

  return (
    <article
      className={`${styles.mon} ${target ? styles.target : ''}`}
      tabIndex={0}
      title={[
        name,
        ...descriptions,
        pokemon.held_items.length ? `${t('roamingLegendRoutes.items')}: ${pokemon.held_items.map(item => formatItem(item.item_name)).join(', ')}` : '',
        ...warnings.map(warning => `${warning.name}: ${warningMessage(warning)}`),
      ].filter(Boolean).join('\n')}
    >
      <div className={styles.sprite}>
        <span hidden aria-label={t('roamingLegendRoutes.gifUnavailable', { name })}>?</span>
        <img
          src={getLocalPokemonGif(pokemon.name)}
          alt=""
          loading="lazy"
          onError={event => {
            event.currentTarget.hidden = true
            event.currentTarget.previousElementSibling.hidden = false
          }}
        />
      </div>
      <div className={styles.monInfo}>
        <div className={styles.monTitle}>
          <strong>{name}</strong>
          {size > 1 ? <span className={styles.hordeBadge}>{size}× {method}</span>
            : target && <span className={styles.targetBadge}>T{pokemon.shiny_tier}</span>}
        </div>
        <div className={styles.rates}>{descriptions.join(' / ')}</div>
        {pokemon.held_items.length > 0 && (
          <div className={styles.items}><span>{t('roamingLegendRoutes.item')}</span> {pokemon.held_items.map(item => formatItem(item.item_name)).join(' · ')}</div>
        )}
        {warnings.length > 0 && (
          <div className={styles.warnings}>
            {warnings.map(warning => (
              <span key={`${warning.type}:${warning.name}`} className={styles.warning} tabIndex={0} title={warningMessage(warning)} aria-label={`${warning.name}: ${warningMessage(warning)}`}>
                ! {warning.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

function SeasonPanel({ season, entries, time, encounterMode }) {
  const { t } = useTranslation()
  const singles = getSeasonRows(entries, season, time, false)
  const hordes = getSeasonRows(entries, season, time, true)
  const rares = singles.filter(row => isRareTarget(row.pokemon))
  const otherSingles = singles.filter(row => !isRareTarget(row.pokemon))
  const showSingles = encounterMode !== 'hordes'
  const showHordes = encounterMode !== 'singles'

  function group(label, rows, empty) {
    return (
      <div className={styles.group}>
        <div className={styles.sectionLabel}><span>{label}</span><b>{rows.length}</b></div>
        <div className={styles.monList}>
          {rows.length ? rows.map(row => <EncounterCard key={`${row.pokemon.name}:${row.key}`} row={row} time={time} />)
            : <p className={styles.empty}>{t(empty)}</p>}
        </div>
      </div>
    )
  }

  return (
    <section className={`${styles.season} ${styles[season.toLowerCase()]}`}>
      <header className={styles.seasonHeader}>
        <div><span className={styles.seasonIndex}>{t('roamingLegendRoutes.seasonIndex', { number: String(SEASONS.indexOf(season) + 1).padStart(2, '0') })}</span><h2>{t(`roamingLegendRoutes.seasons.${season}`)}</h2></div>
        <span className={styles.seasonSymbol} aria-hidden="true">{SEASON_SYMBOLS[season]}</span>
      </header>
      <div className={styles.seasonContent}>
        {showSingles && <>
          {group(t('roamingLegendRoutes.rareTargets'), rares, 'roamingLegendRoutes.noRareTargets')}
          {group(t('roamingLegendRoutes.otherSingles'), otherSingles, 'roamingLegendRoutes.noOtherSingles')}
        </>}
        {showHordes && group(t('roamingLegendRoutes.hordes'), hordes, 'roamingLegendRoutes.noHordes')}
      </div>
    </section>
  )
}

function OverviewList({ label, entries, formatName }) {
  const { t, i18n } = useTranslation()
  return (
    <details className={styles.overviewList}>
      <summary>
        <span>{label}</span>
        <span className={styles.overviewPreview}>{entries.length ? entries.map(formatName).join(' · ') : t('roamingLegendRoutes.noneRecorded')}</span>
        <b>{entries.length} ▾</b>
      </summary>
      <div className={styles.overviewPopover}>
        <strong>{label} · {t('roamingLegendRoutes.allSeasonsAndTimes')}</strong>
        {entries.length ? entries.map(entry => (
          <div className={styles.overviewEntry} key={`${entry.type || 'item'}:${entry.name}`}>
            <span>{formatName(entry)}</span>
            <small>{entry.pokemon.map(name => getTranslatedPokemonName(name, i18n.resolvedLanguage || i18n.language)).join(', ')}{entry.message ? ` — ${getWarningMessage(entry, t)}` : ''}</small>
          </div>
        )) : <p>{t('roamingLegendRoutes.noneRecorded')}.</p>}
      </div>
    </details>
  )
}

export default function RoamingLegendRoutes() {
  const { t } = useTranslation()
  const [region, setRegion] = useState(ENABLED_REGIONS[0])
  const [route, setRoute] = useState(ROUTES[ENABLED_REGIONS[0]][0])
  const [season, setSeason] = useState('all')
  const [time, setTime] = useState('all')
  const [encounterMode, setEncounterMode] = useState('all')
  const [fullscreenError, setFullscreenError] = useState('')
  const studioRef = useRef(null)
  const entries = useMemo(() => getRouteEncounters(pokemonData, region, route), [region, route])
  const overview = useMemo(() => getRouteOverview(entries, getDangerousPokemonWarnings), [entries])
  const routeIndex = ROUTES[region].indexOf(route)
  const visibleSeasons = season === 'all' ? SEASONS : [season]

  useEffect(() => {
    document.body.classList.add('roaming-legend-routes-page')
    return () => document.body.classList.remove('roaming-legend-routes-page')
  }, [])

  useDocumentHead({
    title: t('roamingLegendRoutes.title'),
    description: t('roamingLegendRoutes.description', { regions: ENABLED_REGIONS.map(value => t(`roamingLegendRoutes.regions.${value}`)).join(' & ') }),
    canonicalPath: '/roaming-legend-routes/',
  })

  function changeRegion(event) {
    const nextRegion = event.target.value
    setRegion(nextRegion)
    setRoute(ROUTES[nextRegion][0])
  }

  function changeRoute(offset) {
    const routes = ROUTES[region]
    setRoute(routes[(routeIndex + offset + routes.length) % routes.length])
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await studioRef.current.requestFullscreen()
      setFullscreenError('')
    } catch (error) {
      setFullscreenError(error.message)
    }
  }

  return (
    <div ref={studioRef} className={styles.studio}>
      <div className={styles.topbar}>
        <div className={styles.brand}><span className={styles.brandMark}>S</span><div><span className={styles.eyebrow}>{t('roamingLegendRoutes.brandEyebrow')}</span><strong>{t('roamingLegendRoutes.brandTitle')}</strong></div></div>
        <span className={styles.live}>{t('roamingLegendRoutes.liveLabel')}</span>
      </div>
      <div className={styles.hero}>
        <div><p className={`${styles.eyebrow} ${styles.accent}`}>{t('roamingLegendRoutes.routeBreakdown', { regions: ENABLED_REGIONS.map(value => t(`roamingLegendRoutes.regions.${value}`)).join(' & ') })}</p><h1>{route}</h1><p className={styles.subtitle}>{t(`roamingLegendRoutes.regions.${region}`)}</p></div>
        <div className={styles.heroSide} key={`${region}:${route}`}>
          <OverviewList label={t('roamingLegendRoutes.heldItems')} entries={overview.items} formatName={entry => formatItem(entry.name)} />
          <OverviewList label={t('roamingLegendRoutes.catchRisks')} entries={overview.warnings} formatName={entry => entry.name} />
          <small>{t('roamingLegendRoutes.overviewHint')}</small>
        </div>
      </div>
      <div className={styles.controls} aria-label={t('roamingLegendRoutes.routeControls')}>
        <label>{t('roamingLegendRoutes.region')}<select value={region} onChange={changeRegion}>{ENABLED_REGIONS.map(value => <option key={value} value={value}>{t(`roamingLegendRoutes.regions.${value}`)}</option>)}</select></label>
        <label className={styles.routeControl}>{t('roamingLegendRoutes.location')}<select value={route} onChange={event => setRoute(event.target.value)}>{ROUTES[region].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>{t('roamingLegendRoutes.view')}<select value={season} onChange={event => setSeason(event.target.value)}><option value="all">{t('roamingLegendRoutes.allSeasons')}</option>{SEASONS.map(value => <option key={value} value={value}>{t(`roamingLegendRoutes.seasons.${value}`)}</option>)}</select></label>
        <label>{t('roamingLegendRoutes.time')}<select value={time} onChange={event => setTime(event.target.value)}><option value="all">{t('roamingLegendRoutes.allTimes')}</option><option value="morning">{t('roamingLegendRoutes.times.morning')}</option><option value="day">{t('roamingLegendRoutes.times.day')}</option><option value="night">{t('roamingLegendRoutes.times.night')}</option></select></label>
        <label>{t('roamingLegendRoutes.encounters')}<select value={encounterMode} onChange={event => setEncounterMode(event.target.value)}><option value="all">{t('roamingLegendRoutes.allEncounters')}</option><option value="singles">{t('roamingLegendRoutes.singlesOnly')}</option><option value="hordes">{t('roamingLegendRoutes.hordesOnly')}</option></select></label>
        <button type="button" onClick={() => changeRoute(-1)} aria-label={t('common.previous')} title={t('common.previous')}>←</button>
        <button type="button" onClick={() => changeRoute(1)} aria-label={t('common.next')} title={t('common.next')}>→</button>
        <button className={styles.fullscreen} type="button" onClick={toggleFullscreen}>{t('roamingLegendRoutes.fullscreen')}</button>
      </div>
      {fullscreenError && <p className={styles.error} role="alert">{t('roamingLegendRoutes.fullscreenError', { error: fullscreenError })}</p>}
      <div className={styles.legend}><span>{t('roamingLegendRoutes.legendRareTarget')}</span><span>{t('roamingLegendRoutes.legendCatchRisk')}</span><span>{t('roamingLegendRoutes.legendLure')}</span><span className={styles.legendNote}>{t('roamingLegendRoutes.legendDetails')}</span></div>
      {!entries.length ? <p className={styles.error} role="alert">{t('roamingLegendRoutes.noEncounterData', { route, region: t(`roamingLegendRoutes.regions.${region}`) })}</p> : (
        <div className={`${styles.seasons} ${visibleSeasons.length === 1 ? styles.singleView : ''}`}>
          {visibleSeasons.map(value => <SeasonPanel key={`${region}:${route}:${value}`} season={value} entries={entries} time={time} encounterMode={encounterMode} />)}
        </div>
      )}
      <div className={styles.footer}><span><strong>{t('roamingLegendRoutes.cannotSweetScent')}</strong> · {t('roamingLegendRoutes.warningDisclaimer')}</span><span>{String(routeIndex + 1).padStart(2, '0')} / {ROUTES[region].length}</span></div>
    </div>
  )
}
