import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { useDatabase } from '../../hooks/useDatabase'
import { useTierData } from '../../hooks/useTierData'
import { getLocalPokemonGif, onGifError } from '../../utils/pokemon'
import warData from '../../data/synergy-shiny-war-2026.json'
import { getBonusDayTimers, getCurrentBonusDays, getTypeMatchTuesdayWeek } from './bonusDays'
import { buildMvpRanking, buildTeamRoster, buildWarResults } from './warResults'
import OpeningCutscene from './OpeningCutscene'
import styles from './SynergyShinyWar2026.module.css'

const scoreSourceKeys = {
  Tier: 'synergyShinyWar2026.baseAnnounce',
  Legendary: 'shinyShowcase.legendaryLabel',
  Alpha: 'synergyShinyWar2026.traitBonus.alpha',
  Costumed: 'synergyShinyWar2026.traitBonus.costumed',
  Egg: 'synergyShinyWar2026.traitBonus.egg',
  'Secret Shiny': 'synergyShinyWar2026.traitBonus.secretShiny',
  Safari: 'synergyShinyWar2026.traitBonus.safari',
  Event: 'synergyShinyWar2026.traitBonus.event',
  'Honey Tree': 'synergyShinyWar2026.traitBonus.honeyTree',
  Fossil: 'synergyShinyWar2026.traitBonus.fossil',
  Swarm: 'synergyShinyWar2026.traitBonus.swarm',
  Headbutt: 'synergyShinyWar2026.traitBonus.headbutt',
  MysteriousBall: 'synergyShinyWar2026.traitBonus.mysteryBalls',
  PokedexEntry: 'synergyShinyWar2026.traitBonus.pokedexEntryBonus',
  Sold: 'synergyShinyWar2026.scoreSold',
  Flee: 'synergyShinyWar2026.scoreFled',
}

function HitCard({ hit, teamName, t }) {
  const breakdown = hit.example
    ? [{ source: 'exampleHit', points: hit.points }]
    : hit.breakdown
  return (
    <article className={styles.hit}>
      <img src={getLocalPokemonGif(hit.pokemon)} onError={onGifError(hit.pokemon)} alt="" width="64" height="64" loading="lazy" />
      <div>
        <strong>{hit.player}</strong> hit <strong>{hit.pokemon}</strong>
        <span>{teamName}{hit.example && ` · ${t('synergyShinyWar2026.exampleHit')}`}</span>
        <span>
          {breakdown.map(({ source, points }) => {
            const tier = /^Tier ([0-7])$/.exec(source)
            const key = tier
              ? `synergyShinyWar2026.tierPoints.tier${tier[1]}`
              : scoreSourceKeys[source] || `synergyShinyWar2026.${source === 'exampleHit' ? source : `bonusDays.${source}`}`
            return `${t(key)}: ${points > 0 ? '+' : ''}${points}`
          }).join(' · ')}
        </span>
      </div>
      <strong className={styles.hitPoints}>+{hit.points} {t('synergyShinyWar2026.pts')}</strong>
    </article>
  )
}

function BonusDay({ name, description }) {
  return (
    <div className={styles.bonusDay}>
      <strong>{name}</strong>
      <p>{description}</p>
    </div>
  )
}

function BonusDayTimer({ t, tuesdayTypes }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <section className={styles.infoSection}>
      <details className={styles.scoringDetails}>
        <summary className={styles.summaryHeading}>
          <span>{t('synergyShinyWar2026.bonusDayTimer')}</span>
          <span className={styles.summaryChevron} aria-hidden="true">▼</span>
        </summary>
        <div className={styles.scoringContent}>
          <p className={styles.bonusDescription}>{t('synergyShinyWar2026.bonusDaysDescription')}</p>
          <ul className={styles.timerList}>
            {getBonusDayTimers(now).map(({ key, active, remaining }) => {
              const seconds = Math.ceil(remaining / 1000)
              const duration = t('synergyShinyWar2026.timerDuration', {
                days: Math.floor(seconds / 86400),
                hours: Math.floor(seconds % 86400 / 3600),
                minutes: Math.floor(seconds % 3600 / 60),
                seconds: seconds % 60,
              })
              return (
                <li key={key}>
                  <strong>{t(`synergyShinyWar2026.bonusDays.${key}`)}{active && key === 'typeMatchTuesdays' && tuesdayTypes ? ` (${tuesdayTypes})` : ''}</strong>
                  <span>{t(`synergyShinyWar2026.${active ? 'bonusEndsIn' : 'bonusStartsIn'}`, { duration })}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </details>
    </section>
  )
}

export default function SynergyShinyWar2026() {
  const { t } = useTranslation()
  const [showCutscene, setShowCutscene] = useState(() => {
    const hasSeenCutscene = localStorage.getItem('synergy-war-2026-cutscene-seen')
    return !hasSeenCutscene
  })
  const [cutscenePhase, setCutscenePhase] = useState('active') // 'active', 'transitioning', 'hidden'
  const [currentBonusDays, setCurrentBonusDays] = useState(getCurrentBonusDays)

  useEffect(() => {
    document.body.classList.add('shiny-war-2026-active')
    return () => document.body.classList.remove('shiny-war-2026-active')
  }, [])

  useEffect(() => {
    const interval = setInterval(() => setCurrentBonusDays(getCurrentBonusDays()), 60000)
    return () => clearInterval(interval)
  }, [])

  useDocumentHead({
    title: 'Synergy Shiny War 2026 | Team Synergy',
    description: 'Follow the three teams, their legendary bosses, and shiny hits in the Synergy Shiny War 2026.',
    canonicalPath: '/synergy-shiny-war-2026/',
  })

  const { data, isPending, fetchStatus, error } = useDatabase()
  const { tierPoints, tierLookup } = useTierData()
  const [hitView, setHitView] = useState('teams')
  const results = useMemo(
    () => data ? buildWarResults(data, warData.teams, tierPoints, tierLookup, warData.exampleHits, warData.pokedexEntryBonus, warData.typeMatchTuesdayWeeks) : null,
    [data, tierPoints, tierLookup]
  )
  const mvps = useMemo(() => buildMvpRanking(results?.hits || []), [results])
  const teams = results?.teams || warData.teams.map(team => ({ ...team, roster: buildTeamRoster(team) }))
  const leadingScore = results ? Math.max(0, ...teams.map(team => team.points)) : 0
  const tuesdayWeek = getTypeMatchTuesdayWeek(warData.typeMatchTuesdayWeeks)
  const tuesdayTypes = (tuesdayWeek?.types || []).filter(Boolean).map(type =>
    t(`types.${type.toLowerCase()}`, type.charAt(0).toUpperCase() + type.slice(1).toLowerCase())
  ).join(', ')

  const handleCutscenePhaseChange = (phase) => {
    setCutscenePhase(phase)
  }

  const handleCutsceneComplete = () => {
    try {
      localStorage.setItem('synergy-war-2026-cutscene-seen', 'true')
    } catch (e) {
      console.warn('Failed to save cutscene state to localStorage:', e)
    }
    setCutscenePhase('hidden')
    setTimeout(() => setShowCutscene(false), 500)
  }

  const handleReplayCutscene = () => {
    setShowCutscene(true)
    setCutscenePhase('active')
  }

  const pageContent = (
    <div className={`${styles.page} ${showCutscene && cutscenePhase === 'transitioning' ? styles.cutsceneTransitioning : ''}`}>
      {currentBonusDays.length > 0 && (
        <div className={styles.bonusBanner} role="alert">
          <span className={styles.bonusEmoji}>⭐</span>
          <strong>
            {t('synergyShinyWar2026.currentBonus')}{' '}
            {currentBonusDays.map(key => (
              <span className={styles.activeBonus} key={key}>
                {t(`synergyShinyWar2026.bonusDays.${key}`)}{key === 'typeMatchTuesdays' && tuesdayTypes ? ` (${tuesdayTypes})` : ''}
              </span>
            ))}
          </strong>
          <span className={styles.bonusEmoji}>⭐</span>
        </div>
      )}
      
      <header className={styles.hero}>
        <button
          className={styles.replayButton}
          onClick={handleReplayCutscene}
          aria-label="Replay opening cutscene"
          title="Replay the opening cutscene"
        >
          <span aria-hidden="true">▶</span>
        </button>
        <h1 className={styles.title}>{t('synergyShinyWar2026.title')}</h1>
        
          <p>{t('synergyShinyWar2026.wipWarning')}</p>
        <div className={styles.divider} aria-hidden="true"><span>✦</span></div>
      </header>

      <BonusDayTimer t={t} tuesdayTypes={tuesdayTypes} />

      <section className={styles.arena} aria-labelledby="bosses-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>{t('synergyShinyWar2026.enterTheRaidDen')}</p>
          <h2 id="bosses-heading">{t('synergyShinyWar2026.swordsOfJustice')}</h2>
          <p>{t('synergyShinyWar2026.bossPowerDescription')}</p>
        </div>
        <div className={styles.bossGrid}>
          {teams.map(team => {
            const power = leadingScore > 0 ? (team.points / leadingScore) * 100 : 0
            return (
              <article key={team.id} className={`${styles.boss} ${styles[team.id]}`}>
                <div className={styles.powerLabels}>
                  <span>{t('synergyShinyWar2026.powerLabel')}</span><strong>{results ? `${team.points.toLocaleString()} ${t('synergyShinyWar2026.pts')}` : t('synergyShinyWar2026.unavailable')}</strong>
                </div>
                {results && <div
                  className={styles.powerTrack}
                  role="progressbar"
                  aria-label={`${team.name} power relative to the leader`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(power)}
                  aria-valuetext={`${team.points.toLocaleString()} points; ${Math.round(power)}% of the leading score`}
                >
                  <div className={styles.powerFill} style={{ width: `${power}%` }} />
                </div>}
                <div className={styles.bossStage}>
                  <div className={styles.halo} />
                  <div className={styles.bossFigures}>
                    <img
                      className={styles.captainPortrait}
                      src={team.captainImage}
                      alt={team.captain}
                      width="100"
                      height="150"
                      loading="lazy"
                    />
                    <img
                      className={styles.bossSprite}
                      src={getLocalPokemonGif(team.name)}
                      onError={onGifError(team.name)}
                      alt={team.name}
                      width="192"
                      height="192"
                    />
                  </div>
                </div>
                <p className={styles.bossLabel}>{t('synergyShinyWar2026.bossLabel')}</p>
                <h3>{team.name}</h3>
                <p className={styles.captain}>{t('synergyShinyWar2026.captain')}: {team.captain}</p>
                <p className={styles.captainQuote}><q>{team.captainQuote}</q></p>
                <details className={styles.roster}>
                  <summary>{t('synergyShinyWar2026.teamRoster')} <span>{team.roster.length} {team.roster.length === 1 ? t('synergyShinyWar2026.player') : t('synergyShinyWar2026.players')}</span></summary>
                  {team.roster.length ? (
                    <ul>{team.roster.map(player => (
                      <li key={player.name.toLowerCase()}>
                        <span>{player.name}{player.captain && <> <small>{t('synergyShinyWar2026.captain')}</small></>}</span>
                        <strong>{player.points == null ? t('synergyShinyWar2026.unavailable') : `${player.points.toLocaleString()} ${t('synergyShinyWar2026.pts')}`}</strong>
                      </li>
                    ))}</ul>
                  ) : <p>{t('synergyShinyWar2026.noPlayersAnnounced')}</p>}
                </details>
              </article>
            )
          })}
        </div>
      </section>

      <section className={styles.infoSection} aria-labelledby="scoring-heading">
        <details className={styles.scoringDetails}>
          <summary id="scoring-heading" className={styles.summaryHeading}>
            <span>{t('synergyShinyWar2026.scoringBonusDays')}</span>
            <span className={styles.summaryChevron} aria-hidden="true">▼</span>
          </summary>
          <div className={styles.scoringContent}>
            <div className={styles.scoringCategory}>
              <h3>{t('synergyShinyWar2026.scoring')}</h3>
              <p className={styles.scoringNote}>{t('synergyShinyWar2026.scoringNote')}</p>
              <div className={styles.scoringTable}>
                <div className={styles.scoringSection}>
                  <h4>{t('synergyShinyWar2026.baseAnnounce')}</h4>
                  <ul className={styles.scoringList}>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier0')}</span> <strong>{t('synergyShinyWar2026.tierPoints.50')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier1')}</span> <strong>{t('synergyShinyWar2026.tierPoints.45')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier2')}</span> <strong>{t('synergyShinyWar2026.tierPoints.40')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier3')}</span> <strong>{t('synergyShinyWar2026.tierPoints.25')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier4')}</span> <strong>{t('synergyShinyWar2026.tierPoints.15')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier5')}</span> <strong>{t('synergyShinyWar2026.tierPoints.10')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier6')}</span> <strong>{t('synergyShinyWar2026.tierPoints.5')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.tierPoints.tier7')}</span> <strong>{t('synergyShinyWar2026.tierPoints.3')}</strong></li>
                  </ul>
                </div>
                
                <div className={styles.scoringSection}>
                  <h4>{t('synergyShinyWar2026.traitBonuses')}</h4>
                  <ul className={styles.scoringList}>
                    <li><span>{t('synergyShinyWar2026.traitBonus.alpha')}</span> <strong>{t('synergyShinyWar2026.traitBonus.alphaPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.costumed')}</span> <strong>{t('synergyShinyWar2026.traitBonus.costumPoints')}</strong> <span className={styles.note}>{t('synergyShinyWar2026.traitBonus.costumNote')}</span></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.egg')}</span> <strong>{t('synergyShinyWar2026.traitBonus.eggPoints')}</strong> <span className={styles.note}>{t('synergyShinyWar2026.traitBonus.eggNote')}</span></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.headbutt')}</span> <strong>{t('synergyShinyWar2026.traitBonus.headbuttPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.secretShiny')}</span> <strong>{t('synergyShinyWar2026.traitBonus.secretPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.safari')}</span> <strong>{t('synergyShinyWar2026.traitBonus.safariPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.event')}</span> <strong>{t('synergyShinyWar2026.traitBonus.eventPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.honeyTree')}</span> <strong>{t('synergyShinyWar2026.traitBonus.honeyPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.fossil')}</span> <strong>{t('synergyShinyWar2026.traitBonus.fossilPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.swarm')}</span> <strong>{t('synergyShinyWar2026.traitBonus.swarmPoints')}</strong></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.mysteryBalls')}</span> <strong>{t('synergyShinyWar2026.traitBonus.mysteryBallsPoints')}</strong> <span className={styles.note}>{t('synergyShinyWar2026.traitBonus.mysteryBallsNote')}</span></li>
                    <li><span>{t('synergyShinyWar2026.traitBonus.pokedexEntryBonus')}</span> <strong>{t('synergyShinyWar2026.traitBonus.pokedexEntryBonusPoints')}</strong></li>
                  </ul>
                </div>
              </div>
            </div>
            
            <div className={styles.scoringCategory}>
              <h3>{t('synergyShinyWar2026.bonusDaysTitle')}</h3>
              <p className={styles.bonusDescription}>{t('synergyShinyWar2026.bonusDaysDescription')}</p>
              <div className={styles.bonusDaysList}>
                <BonusDay 
                  name={`${t('synergyShinyWar2026.bonusDays.typeMatchTuesdays')}${tuesdayTypes ? ` (${tuesdayTypes})` : ''}`}
                  description={t('synergyShinyWar2026.typeMatchDescription')}
                />
                <BonusDay 
                  name={t('synergyShinyWar2026.bonusDays.fishingFriday')}
                  description={t('synergyShinyWar2026.fishingDescription')}
                />
                <BonusDay 
                  name={t('synergyShinyWar2026.bonusDays.singleSaturdays')}
                  description={t('synergyShinyWar2026.singleDescription')}
                />
                <BonusDay 
                  name={t('synergyShinyWar2026.bonusDays.safariSunday')}
                  description={t('synergyShinyWar2026.safariDescription')}
                />
              </div>
            </div>
          </div>
        </details>
      </section>

      <section className={styles.hitSection} aria-labelledby="hits-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>{t('synergyShinyWar2026.battleLog')}</p>
          <h2 id="hits-heading">{t('synergyShinyWar2026.hitList')}</h2>
        </div>
        <div className={styles.viewToggle} role="group" aria-label={t('synergyShinyWar2026.hitList')}>
          
          <button type="button" aria-pressed={hitView === 'teams'} onClick={() => setHitView('teams')}>{t('synergyShinyWar2026.teamColumns')}</button>
          <button type="button" aria-pressed={hitView === 'all'} onClick={() => setHitView('all')}>{t('synergyShinyWar2026.allHits')}</button>
          <button type="button" aria-pressed={hitView === 'mvp'} onClick={() => setHitView('mvp')}>MVP</button>
        </div>
        {isPending ? (
          <div className={styles.empty} role="status">
            {fetchStatus === 'paused' ? t('synergyShinyWar2026.waitingToRetry') : t('synergyShinyWar2026.loadingResults')}
          </div>
        ) : error ? (
          <div className={styles.empty} role="alert">{t('synergyShinyWar2026.errorLoading')}</div>
        ) : hitView === 'teams' && results ? (
          <div className={styles.hitColumns}>
            {teams.map(team => {
              const teamHits = results.hits.filter(hit => hit.team === team.id)
              return (
                <section key={team.id} className={styles.hitColumn} aria-label={`${team.name} ${t('synergyShinyWar2026.hitList')}`}>
                  <h3>{team.name}</h3>
                  {teamHits.length ? (
                    <div className={styles.columnHits}>
                      {teamHits.map(hit => <HitCard key={hit.id} hit={hit} teamName={team.name} t={t} />)}
                    </div>
                  ) : <p className={styles.columnEmpty}>{t('synergyShinyWar2026.noHitsColumn')}</p>}
                </section>
              )
            })}
          </div>
        ) : hitView === 'mvp' && mvps.length ? (
          <ol className={styles.mvpList}>
            {mvps.map((member, index) => {
              const team = teams.find(entry => entry.id === member.team)
              return (
                <li key={member.key} className={`${styles.mvp} ${index < 3 ? styles[`mvpRank${index + 1}`] : ''}`}>
                  <span className={styles.mvpRank} aria-hidden="true">#{index + 1}</span>
                  <div className={styles.mvpMember}>
                    <strong>{member.name}</strong>
                    <span>{team?.name || member.team}</span>
                  </div>
                  <div className={styles.mvpShinies}>
                    {member.hits.map(hit => (
                      <img key={hit.id} src={getLocalPokemonGif(hit.pokemon)} onError={onGifError(hit.pokemon)} alt={hit.pokemon} title={hit.pokemon} width="56" height="56" loading="lazy" />
                    ))}
                  </div>
                  <strong className={styles.mvpPoints}>{member.points.toLocaleString()} {t('synergyShinyWar2026.pts')}</strong>
                </li>
              )
            })}
          </ol>
        ) : hitView !== 'mvp' && results?.hits.length ? (
          <div className={styles.hitList}>
            {results.hits.map(hit => {
              const team = teams.find(entry => entry.id === hit.team)
              return <HitCard key={hit.id} hit={hit} teamName={team?.name || hit.team} t={t} />
            })}
          </div>
        ) : (
          <div className={styles.empty}>
            <span aria-hidden="true">✦</span>
            <strong>{t('synergyShinyWar2026.battleLogAwaits')}</strong>
            <p>{t('synergyShinyWar2026.noShinyHits')}</p>
          </div>
        )}
      </section>
    </div>
  )

  return (
    <>
      {pageContent}
      {showCutscene && (
        <OpeningCutscene 
          teams={warData.teams} 
          onComplete={handleCutsceneComplete} 
          onPhaseChange={handleCutscenePhaseChange} 
          cutscenePhase={cutscenePhase} 
        />
      )}
    </>
  )
}
