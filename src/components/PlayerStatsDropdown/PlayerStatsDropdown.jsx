import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './PlayerStatsDropdown.module.css'

export default function PlayerStatsDropdown({ winners, data }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)

  if (!winners) return null

  useEffect(() => {
    const handleClickAway = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('click', handleClickAway)
      return () => document.removeEventListener('click', handleClickAway)
    }
  }, [isOpen])

  const formatCaughtDate = (date) => {
    const parsed = new Date(date)
    if (Number.isNaN(parsed.getTime())) return null
    return parsed.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    })
  }

  const formatWeekRange = (range) => {
    if (!range) return null
    const firstDate = formatCaughtDate(range.firstDate)
    const lastDate = formatCaughtDate(range.lastDate)
    if (!firstDate || !lastDate) return null
    return `${firstDate} to ${lastDate} (${range.days} ${range.days === 1 ? 'day' : 'days'})`
  }

  const stats = [
    {
      title: 'The Luckiest Player!',
      subtitle: '(The Player with the least Average per Shiny)',
      player: winners.luckiest,
      value: `${winners.luckiest.averageEncounter.toFixed(0)} avg encounters`,
    },
    {
      title: 'The Unluckiest Player!',
      subtitle: '(The Player with the highest Average Per Shiny)',
      player: winners.unluckiest,
      value: `${winners.unluckiest.averageEncounter.toFixed(0)} avg encounters`,
    },
    {
      title: 'The Highest Dry Streak!',
      subtitle: '(The Player with the highest Encounter Shiny)',
      player: winners.highestDryStreak,
      value: `${winners.highestDryStreak.maxEncounter.toLocaleString()} encounters`,
      pokemon: winners.highestDryStreak.maxEncounterPokemon,
    },
    {
      title: 'The Least Encounter Pokemon!',
      subtitle: '(The Player with the least encounter shiny)',
      player: winners.leastEncounter,
      value: `${winners.leastEncounter.minEncounter.toLocaleString()} encounters`,
      pokemon: winners.leastEncounter.minEncounterPokemon,
    },
    {
      title: 'Most Rares!',
      subtitle: '(The Player with the most shinies with Tier 2, 1 or 0)',
      player: winners.mostRares,
      value: `${winners.mostRares.rareCount} rare shinies`,
      pokemons: winners.mostRares.rarePokemons,
    },
    {
      title: 'Most Phases!',
      subtitle: '(The Player with the most shinies caught in a single route)',
      player: winners.mostPhases,
      value: `${winners.mostPhases.phasesCount} shinies`,
      route: winners.mostPhases.topRoute,
    },
    {
      title: 'Most Shinies in a Week!',
      subtitle: '(The Player who caught the most shinies within a single 7-day period)',
      player: winners.mostInWeek,
      value: `${winners.mostInWeek.mostInWeekCount} shinies`,
      pokemons: winners.mostInWeek.mostInWeekPokemons,
      weekRange: formatWeekRange(winners.mostInWeek.mostInWeekRange),
    },
  ]

  return (
    <div className={styles.container} ref={containerRef}>
      <button
        className={styles.button}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Toggle player statistics"
      >
        Player Leaderboards {isOpen ? '▼' : '►'}
      </button>

      {isOpen && (
        <div className={styles.dropdown}>
          {stats.map((stat, index) => (
            <div key={index} className={styles.statItem}>
              <div className={styles.title}>{stat.title}</div>
              <div className={styles.subtitle}>{stat.subtitle}</div>
              <div className={styles.content}>
                <div className={styles.playerName}>{stat.player.name}</div>
                <div className={styles.value}>{stat.value}</div>
                {stat.pokemon && (
                  <div className={styles.pokemon}>
                    Pokémon: <strong>{stat.pokemon}</strong>
                  </div>
                )}
                {stat.pokemons && stat.pokemons.length > 0 && (
                  <div className={styles.pokemons}>
                    {t('common.pokemon')}: <strong>{stat.pokemons.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(', ')}</strong>
                  </div>
                )}
                {stat.weekRange && (
                  <div className={styles.route}>
                    Dates: <strong>{stat.weekRange}</strong>
                  </div>
                )}
                {stat.route && (
                  <div className={styles.route}>
                    Top Route: <strong>{stat.route}</strong>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
