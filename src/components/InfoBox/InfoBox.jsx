import { useRef, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { getTranslatedPokemonName } from '../../utils/translateData'
import styles from './InfoBox.module.css'

const TRAIT_CHECKS = [
  { key: 'Secret Shiny', labelKey: 'shinyShowcase.secretLabel', cls: 'tagSecret' },
  { key: 'Alpha', labelKey: 'shinyShowcase.alphaLabel', cls: 'tagAlpha' },
  { key: 'Egg', labelKey: 'shinyShowcase.eggLabel', cls: 'tagEgg' },
  { key: 'Safari', labelKey: 'shinyShowcase.safariLabel', cls: 'tagSafari' },
  { key: 'Honey Tree', labelKey: 'shinyShowcase.honeyLabel', cls: 'tagHoney' },
  { key: 'Fossil', labelKey: 'shinyShowcase.fossilLabel', cls: 'tagFossil' },
  { key: 'Fishing', labelKey: 'shinyShowcase.fishingLabel', cls: 'tagFishing' },
  { key: 'Swarm', labelKey: 'shinyShowcase.swarmLabel', cls: 'tagSwarm' },
  { key: 'Headbutt', labelKey: 'shinyShowcase.headbuttLabel', cls: 'tagHeadbutt' },
  { key: 'Altering Cave', labelKey: 'shinyShowcase.alteringCaveLabel', cls: 'tagAlteringCave' },
  { key: 'Pkid', labelKey: 'shinyShowcase.pkidLabel', cls: 'tagEvent' },
  { key: 'Event', labelKey: 'shinyShowcase.eventLabel', cls: 'tagEvent' },
  { key: 'Costumed', labelKey: 'shinyShowcase.costumedLabel', cls: 'tagEvent' },
  { key: 'Favourite', labelKey: 'shinyShowcase.favouriteLabel', cls: 'tagFav' },
  { key: 'Legendary', labelKey: 'shinyShowcase.legendaryLabel', cls: 'tagLegend' },
  { key: 'MysteriousBall', labelKey: 'shinyShowcase.mysteryLabel', cls: 'tagMystery' },
  { key: 'Reaction', labelKey: 'shinyShowcase.reactionLabel', cls: 'tagReaction' },
] 

const API_FIELDS = [
  { key: 'ivs', labelKey: 'shinyShowcase.ivsLabel' },
  { key: 'nature', labelKey: 'shinyShowcase.natureLabel' },
  { key: 'location', labelKey: 'shinyShowcase.locationLabel', fallback: 'Location' },
  { key: 'encounter_method', labelKey: 'shinyShowcase.methodLabel', fallback: 'Encounter Type' },
  { key: 'date_caught', labelKey: 'shinyShowcase.caughtLabel' },
  { key: 'encounter_count', labelKey: 'shinyShowcase.encountersLabel', fallback: 'Encounter Count' },
  { key: 'nickname', labelKey: 'shinyShowcase.nicknameLabel' },
  { key: 'variant', labelKey: 'shinyShowcase.variantLabel' },
]

function getShinyWarsInfo(shiny) {
  if (!shiny) return null

  const dateStr = shiny.date_caught || shiny.Date || shiny['Caught Date'] || shiny.Caught
  if (dateStr) {
    const dateObj = new Date(dateStr)
    if (!isNaN(dateObj.getTime())) {
      // date_caught is recorded in PST wall-clock time (mislabeled as UTC); shift +8h to true UTC
      const pstShifted = new Date(dateObj.getTime() + 8 * 60 * 60 * 1000)
      const caughtDate = Date.UTC(
        pstShifted.getUTCFullYear(),
        pstShifted.getUTCMonth(),
        pstShifted.getUTCDate()
      )

      const sw2026Start = Date.UTC(2026, 7, 1)   // Aug 1 0:00 UTC (4pm PST Jul 31)
      const sw2026End   = Date.UTC(2026, 7, 28)  // Aug 28, 2026

      const sw2025Start = Date.UTC(2025, 6, 11)  // Jul 11, 2025
      const sw2025End   = Date.UTC(2025, 7, 8)   // Aug 8, 2025

      const sw2024Start = Date.UTC(2024, 6, 22)  // Jul 22, 2024
      const sw2024End   = Date.UTC(2024, 8, 22)  // Sep 22, 2024

      if (caughtDate >= sw2026Start && caughtDate <= sw2026End) {
        return { labelKey: 'shinyShowcase.shinyWars2026', cls: 'tagShinyWars2026' }
      }
      if (caughtDate >= sw2025Start && caughtDate <= sw2025End) {
        return { labelKey: 'shinyShowcase.shinyWars2025', cls: 'tagShinyWars2025' }
      }
      if (caughtDate >= sw2024Start && caughtDate <= sw2024End) {
        return { labelKey: 'shinyShowcase.shinyWars2024', cls: 'tagShinyWars2024' }
      }

      // Exit early if date string existed but was out of event bounds
      return null
    }
  }

  // Fallback: only runs when no valid date string exists
  const month = shiny.Month?.trim()
  const year = String(shiny.Year || '').trim()

  if (year === '2026' && month === 'August') {
    return { labelKey: 'shinyShowcase.shinyWars2026', cls: 'tagShinyWars2026' }
  }
  if (year === '2025' && (month === 'July' || month === 'August')) {
    return { labelKey: 'shinyShowcase.shinyWars2025', cls: 'tagShinyWars2025' }
  }
  if (year === '2024' && (month === 'July' || month === 'August' || month === 'September')) {
    return { labelKey: 'shinyShowcase.shinyWars2024', cls: 'tagShinyWars2024' }
  }

  return null
}

// Format date to readable format
function formatDate(dateStr, localize = true) {
  if (!dateStr) return null
  try {
    if (!localize) {
      const parts = dateStr.split('-')
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10)
        const month = parseInt(parts[1], 10)
        const day = parseInt(parts[2], 10)
        
        if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
          const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
          const monthName = monthNames[month - 1] || ''
          return `${monthName} ${day}, ${year}`
        }
      }
      
      const date = new Date(dateStr + 'T00:00:00Z')
      if (!isNaN(date.getTime())) {
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        return `${monthNames[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`
      }
    } else {
      const date = new Date(dateStr)
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    }
    
    return null
  } catch {
    return null
  }
}

// Format encounter count with commas
function formatEncounterCount(count) {
  if (!count && count !== 0) return null
  return Number(count).toLocaleString()
}

export default function InfoBox({
  shiny,
  points,
  customText,
  localizeDates = true,
  showOnMobile = false,
  hunterOfTheMonthContribution = false,
}) {
  const { t, i18n } = useTranslation()
  const boxRef = useRef(null)

  const translatedPokemonName = useMemo(() => {
    if (!shiny?.Pokemon) return ''
    return getTranslatedPokemonName(shiny.Pokemon, i18n.language)
  }, [shiny?.Pokemon, i18n.language])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return

    const span = box.parentElement
    if (!span) return

    const handleMouseEnter = () => {
      const spanRect = span.getBoundingClientRect()
      const viewportWidth = document.documentElement.clientWidth
      const viewportHeight = document.documentElement.clientHeight
      const isMobile = window.innerWidth <= 900
      const boxWidth = isMobile ? 100 : 180
      const boxHeight = box.offsetHeight

      const parentDiv = span.parentElement
      const isFavorite = parentDiv && parentDiv.className && parentDiv.className.includes('bigShiny')

      let left

      if (isFavorite) {
        left = spanRect.right + (isMobile ? 25 : 60)
      } else {
        const fitsRight = spanRect.right + boxWidth + 8 <= viewportWidth
        const fitsLeft = spanRect.left - boxWidth - 8 >= 0

        if (fitsRight) {
          left = spanRect.right + 8
        } else if (fitsLeft) {
          left = spanRect.left - boxWidth - 8
        } else {
          left = spanRect.right + 8
        }
      }

      let top = spanRect.top + spanRect.height / 2 - boxHeight / 2
      top = Math.max(8, Math.min(top, viewportHeight - boxHeight - 8))

      box.style.left = left + 'px'
      box.style.top = top + 'px'
    }

    if (!showOnMobile) {
      span.addEventListener('mouseenter', handleMouseEnter)
      return () => span.removeEventListener('mouseenter', handleMouseEnter)
    }

    if (showOnMobile) {
      const spanRect = span.getBoundingClientRect()
      const viewportWidth = document.documentElement.clientWidth
      const viewportHeight = document.documentElement.clientHeight
      const boxWidth = 180
      const boxHeight = box.offsetHeight

      let left = spanRect.right + 8
      const fitsRight = spanRect.right + boxWidth + 8 <= viewportWidth
      if (!fitsRight) {
        left = Math.max(8, spanRect.left - boxWidth - 8)
      }

      let top = spanRect.top + spanRect.height / 2 - boxHeight / 2
      top = Math.max(8, Math.min(top, viewportHeight - boxHeight - 8))

      box.style.left = left + 'px'
      box.style.top = top + 'px'
    }
  }, [showOnMobile])

  const activeTraits = useMemo(() => {
    const traits = TRAIT_CHECKS.filter(
      t => shiny[t.key]?.toLowerCase() === 'yes'
    )
    const shinyWars = getShinyWarsInfo(shiny)
    if (shinyWars) {
      traits.unshift(shinyWars)
    }
    return traits
  }, [shiny])

  const activeApiFields = useMemo(() => {
    return API_FIELDS.filter(field => {
      const value = shiny[field.key] ?? (field.fallback ? shiny[field.fallback] : undefined)
      if (value === null || value === undefined || value === '') return false
      return true
    }).map(field => {
      const raw = shiny[field.key] ?? (field.fallback ? shiny[field.fallback] : undefined)
      return {
        ...field,
        value: field.key === 'date_caught'
          ? formatDate(raw, localizeDates)
          : field.key === 'encounter_count'
          ? formatEncounterCount(raw)
          : raw
      }
    })
  }, [shiny, localizeDates])

  let reactionUrl = shiny['Reaction Link']?.trim()
  if (reactionUrl && !/^https?:\/\//i.test(reactionUrl)) {
    reactionUrl = 'https://' + reactionUrl
  }

  return (
    <div 
      className={`${styles.infoBox} ${showOnMobile ? styles.showMobile : ''}`} 
      ref={boxRef}
      data-show-mobile={showOnMobile}
    >
      <strong>{customText || translatedPokemonName}</strong>
      {hunterOfTheMonthContribution && (
        <div className={styles.hunterOfTheMonthContribution}>
          {t('shinyShowcase.contributedToHunterOfTheMonth')}
        </div>
      )}
      {points !== undefined && (
        <div className={styles.detail}>({points} pts)</div>
      )}
      {activeTraits.length > 0 && (
        <div className={styles.tags}>
          {activeTraits.map(trait => {
            const label = trait.labelKey ? t(trait.labelKey) : trait.label
            if (trait.key === 'Reaction' && reactionUrl) {
              return (
                <a
                  key={trait.key}
                  href={reactionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${styles.tag} ${styles[trait.cls]}`}
                >
                  {label}
                </a>
              )
            }
            return (
              <span key={trait.key} className={`${styles.tag} ${styles[trait.cls]}`}>
                {label}
              </span>
            )
          })}
        </div>
      )}
      {activeApiFields.length > 0 && (
        <div className={styles.apiDetails}>
          {activeApiFields.map(field => (
            <div key={field.key} className={styles.detailRow}>
              <span className={styles.label}>{t(field.labelKey)}:</span>
              <span className={styles.value}>{field.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}