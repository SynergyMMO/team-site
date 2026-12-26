import { memo, useMemo, useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import InfoBox from '../InfoBox/InfoBox'
import costumesData from '../../data/costumes.json'
import { getLocalPokemonGif, onGifError, getBasePokemonName } from '../../utils/pokemon'
import { getAssetUrl } from '../../utils/assets'
import { getBattleCostumePath } from '../../utils/costumeSprites'
import styles from './ShinyItem.module.css'

// Mapping of traits to CSS classes
const TRAIT_CLASSES = {
  Alpha: ['alphaPokemon', 'glowAlpha'],
  'Secret Shiny': ['glowPokemon'],
  Favourite: ['favouritePokemon'],
}

// Mapping of icons — use base URL prefix for public asset paths
const BASE = import.meta.env.BASE_URL || '/'
const COSTUME_SPRITE_BASES = new Map(
  costumesData.map(costume => [costume.name.toLowerCase(), costume])
)

function getCostumeSpritePath(pokemon) {
  const costume = COSTUME_SPRITE_BASES.get(String(pokemon || '').trim().toLowerCase())
  if (!costume) return null

  return getAssetUrl(getBattleCostumePath(costume, { shiny: true, gender: 'm' }))
}

const ICON_MAP = {
  'Secret Shiny': [`${BASE}images/Shiny Showcase/secretshiny.png`, 'secretIcon'],
  'Honey Tree': [`${BASE}images/Shiny Showcase/honey.png`, 'honeyIcon'],
  Egg: [`${BASE}images/Shiny Showcase/egg.png`, 'eggIcon'],
  Safari: [`${BASE}images/Shiny Showcase/safari.png`, 'safariIcon'],
  Fossil: [`${BASE}images/Shiny Showcase/fossil.png`, 'fossilIcon'],
  Fishing: [`${BASE}images/Shiny Showcase/fishing.png`, 'fishingIcon'],
  Swarm: [`${BASE}images/Shiny Showcase/swarm.png`, 'swarmIcon'],
  Headbutt: [`${BASE}images/Shiny Showcase/headbutt.png`, 'headbuttIcon'],
  'Altering Cave': [`${BASE}images/Shiny Showcase/alteringcave.png`, 'alteringCaveIcon'],
  Pkid: [`${BASE}images/pkid.png`, 'pkidIcon'],
  Event: [`${BASE}images/Shiny Showcase/event.png`, 'eventIcon'],
  '2026 Team War': [`${BASE}images/Shiny Showcase/teamwar2026.svg`, 'eventIcon'],
  MysteriousBall: [`${BASE}images/Shiny Showcase/mysteriousball.gif`, 'mysteriousballGif'],
  Favourite: [`${BASE}images/Shiny Showcase/heart.png`, 'favouriteHeart'],
  Costumed: [`${BASE}images/Shiny Showcase/costumed.png`, 'costumedIcon'],
}

const ICON_TITLES = {
  Pkid: 'Particle: PKid',
  Costumed: 'Costumed Mons',
}
const ICON_TRANSLATION_KEYS = {
  'Secret Shiny': 'shinyShowcase.secretShiny',
  'Honey Tree': 'shinyShowcase.honeyTree',
  Egg: 'shinyShowcase.eggs',
  Safari: 'shinyShowcase.safari',
  Fossil: 'shinyShowcase.fossils',
  Fishing: 'shinyShowcase.fishing',
  Swarm: 'shinyShowcase.swarm',
  Headbutt: 'shinyShowcase.headbutt',
  'Altering Cave': 'shinyShowcase.alteringCave',
  Event: 'shinyShowcase.event',
  '2026 Team War': 'shinyShowcase.shinyWars2026',
  MysteriousBall: 'shinyShowcase.mysteriousBall',
  Costumed: 'shinyShowcase.costumedPokemon',
}

// Detect if device is mobile
function isMobileDevice() {
  const userAgent = navigator.userAgent || navigator.vendor || window.opera
  // Check for common mobile user agents
  const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent.toLowerCase())
  // Also check for touch capability
  const hasTouch = () => {
    return (
      ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0) ||
      (navigator.msMaxTouchPoints > 0)
    )
  }
  return isMobile || hasTouch()
}

function getShinyWarsBanner(shiny) {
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
        pstShifted.getUTCDate(),
        pstShifted.getUTCHours(),
        pstShifted.getUTCMinutes()
      )

      const sw2026Start = Date.UTC(2026, 7, 1, 0, 0, 0)   // Aug 1 0:00 UTC (4pm PST Jul 31)
      const sw2026End   = Date.UTC(2026, 7, 28, 23, 59, 59)

      const sw2025Start = Date.UTC(2025, 6, 11, 0, 0, 0)
      const sw2025End   = Date.UTC(2025, 7, 8, 23, 59, 59)

      const sw2024Start = Date.UTC(2024, 6, 22, 0, 0, 0)
      const sw2024End   = Date.UTC(2024, 8, 22, 23, 59, 59)

      if (caughtDate >= sw2026Start && caughtDate <= sw2026End) {
        return { shortText: 'SW26', fullText: 'Shiny Wars 2026', year: '2026' }
      }
      if (caughtDate >= sw2025Start && caughtDate <= sw2025End) {
        return { shortText: 'SW25', fullText: 'Shiny Wars 2025', year: '2025' }
      }
      if (caughtDate >= sw2024Start && caughtDate <= sw2024End) {
        return { shortText: 'SW24', fullText: 'Shiny Wars 2024', year: '2024' }
      }

      // Exit early if date string existed but was out of event bounds
      return null
    }
  }

  // Fallback: only runs when no valid date string exists
  const month = shiny.Month?.trim()
  const year = String(shiny.Year || '').trim()

  if (year === '2026' && month === 'August') {
    return { shortText: 'SW26', fullText: 'Shiny Wars 2026', year: '2026' }
  }
  if (year === '2025' && (month === 'July' || month === 'August')) {
    return { shortText: 'SW25', fullText: 'Shiny Wars 2025', year: '2025' }
  }
  if (year === '2024' && (month === 'July' || month === 'August' || month === 'September')) {
    return { shortText: 'SW24', fullText: 'Shiny Wars 2024', year: '2024' }
  }

  return null
}

function wasCaughtPreviousMonth(shiny) {
  const now = new Date()
  const previousMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  const dateStr = shiny.date_caught || shiny.Date || shiny['Caught Date'] || shiny.Caught

  if (dateStr) {
    const dateObj = new Date(dateStr)
    if (!Number.isNaN(dateObj.getTime())) {
      // date_caught is recorded as PST wall-clock time mislabeled as UTC.
      const caughtDate = new Date(dateObj.getTime() + 8 * 60 * 60 * 1000)
      return caughtDate.getUTCFullYear() === previousMonth.getUTCFullYear()
        && caughtDate.getUTCMonth() === previousMonth.getUTCMonth()
    }
  }

  const month = String(shiny.Month || '').trim().toLowerCase()
  const year = Number(shiny.Year)
  const monthIndex = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ].indexOf(month)

  return year === previousMonth.getUTCFullYear() && monthIndex === previousMonth.getUTCMonth()
}

function ShinyItem({ shiny, points, userName, localizeDates = true, highlightPreviousMonth = false }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const shinyGifPath = useMemo(() => getLocalPokemonGif(shiny.Pokemon), [shiny.Pokemon])
  const isCostumed = shiny.Costumed?.toLowerCase() === 'yes'
  const costumeSpritePath = isCostumed ? getCostumeSpritePath(shiny.Pokemon) : null
  const [loadedCostumeSpritePath, setLoadedCostumeSpritePath] = useState(null)
  const [isMobile] = useState(isMobileDevice())
  const [showInfoBoxMobile, setShowInfoBoxMobile] = useState(false)
  const wrapperRef = useRef(null)
  const lastTapTimeRef = useRef(0)
  const tapTimeoutRef = useRef(null)
  const lastScrollTimeRef = useRef(0)
  const lastScrollYRef = useRef(0)

  // Container CSS classes based on traits
  const containerClasses = useMemo(() => {
    const classes = [styles.gifContainer]
    Object.entries(TRAIT_CLASSES).forEach(([key, classNames]) => {
      if (shiny[key]?.toLowerCase() === 'yes') {
        classNames.forEach(c => classes.push(styles[c]))
      }
    })
    return classes.join(' ')
  }, [shiny])

const bannerInfo = useMemo(() => {
  return getShinyWarsBanner(shiny)
}, [shiny])
  const icons = useMemo(() => {
    const iconList = []
    const hasEgg = shiny.Egg?.toLowerCase() === 'yes'

    Object.entries(ICON_MAP).forEach(([key, [src, cls]]) => {
      if (shiny[key]?.toLowerCase() === 'yes') {
        const extraClass = [styles[cls]]
        if (key === 'Pkid' && hasEgg) {
          extraClass.push(styles.pkidWithEgg)
        }
        iconList.push(
          <img
            key={key}
            src={src}
            className={extraClass.join(' ')}
            alt={ICON_TRANSLATION_KEYS[key] ? t(ICON_TRANSLATION_KEYS[key]) : key}
            title={ICON_TITLES[key] || (ICON_TRANSLATION_KEYS[key] ? t(ICON_TRANSLATION_KEYS[key]) : key)}
            width="20"
            height="20"
            loading="lazy"
          />
        )
      }
    })

    let reactionUrl = shiny['Reaction Link']?.trim()
    if (reactionUrl && !/^https?:\/\//i.test(reactionUrl)) {
      reactionUrl = 'https://' + reactionUrl
    }
    if (reactionUrl) {
      iconList.push(
        <img
          key="reaction"
          src={`${BASE}images/Shiny Showcase/reaction.png`}
          className={styles.reactionIcon}
          alt="Reaction"
          width="18"
          height="18"
          loading="lazy"
          onClick={e => {
            e.stopPropagation()
            window.open(reactionUrl, '_blank')
          }}
        />
      )
    }

    return iconList
  }, [shiny, t])

  const isSold = shiny.Sold?.toLowerCase() === 'yes'
  const isHunterOfTheMonthContribution = highlightPreviousMonth && wasCaughtPreviousMonth(shiny)

  // Conditional override for InfoBox text
  const infoText = userName === 'Strength' && shiny.Pokemon === 'zorua'
    ? 'Never forget reactive gas...'
    : shiny.infoText

  // Handle gif click for mobile and desktop
  const handleGifClick = (e) => {
    // On mobile, prevent default click behavior to avoid double navigation
    if (isMobile) {
      e.preventDefault()
      return
    }
    // Desktop: navigate immediately
    navigate(`/pokemon/${getBasePokemonName(shiny.Pokemon).toLowerCase()}`)
  }

  const handleGifError = (e) => {
    if (
      costumeSpritePath
      && e.currentTarget.src === new URL(costumeSpritePath, document.baseURI).href
    ) {
      setLoadedCostumeSpritePath(null)
      e.currentTarget.src = shinyGifPath
      return
    }

    onGifError(shiny.Pokemon)(e)
  }

  const handleGifLoad = (e) => {
    if (
      costumeSpritePath
      && e.currentTarget.src === new URL(costumeSpritePath, document.baseURI).href
    ) {
      setLoadedCostumeSpritePath(costumeSpritePath)
    }
  }

  // Handle double-tap on mobile
  const handleGifTouchEnd = () => {
    if (!isMobile) return

    // Ignore touch events that happen within 300ms of a scroll event
    const now = Date.now()
    if (now - lastScrollTimeRef.current < 300) {
      return
    }

    const timeSinceLastTap = now - lastTapTimeRef.current

    if (timeSinceLastTap < 500) {
      // Double tap detected - navigate
      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current)
      lastTapTimeRef.current = 0
      setShowInfoBoxMobile(false) // Close the InfoBox before navigating
      navigate(`/pokemon/${getBasePokemonName(shiny.Pokemon).toLowerCase()}`)
    } else {
      // First tap - show InfoBox
      lastTapTimeRef.current = now
      setShowInfoBoxMobile(true)
      
      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current)
      tapTimeoutRef.current = setTimeout(() => {
        lastTapTimeRef.current = 0
      }, 500)
    }
  }

  // Close InfoBox on outside click/touch for mobile and on scroll
  useEffect(() => {
    if (!isMobile || !showInfoBoxMobile) return

    // Initialize scroll position when info box is shown
    lastScrollYRef.current = window.scrollY || window.pageYOffset

    const handleOutsideClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowInfoBoxMobile(false)
      }
    }

    const handleOutsideTouch = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowInfoBoxMobile(false)
      }
    }

    // Use requestAnimationFrame to continuously check scroll position
    // This captures momentum scrolling on mobile which doesn't fire scroll events
    let rafId = null
    const checkScroll = () => {
      const currentScrollY = window.scrollY || window.pageYOffset
      const scrollChanged = Math.abs(currentScrollY - lastScrollYRef.current) > 2
      
      if (scrollChanged) {
        lastScrollYRef.current = currentScrollY
        lastScrollTimeRef.current = Date.now()
        setShowInfoBoxMobile(false)
        return // Stop monitoring after scroll detected
      }
      
      // Continue checking for scroll
      rafId = requestAnimationFrame(checkScroll)
    }

    // Start the RAF loop
    rafId = requestAnimationFrame(checkScroll)

    // Also attach touch/click listeners for catching outside interactions
    document.addEventListener('click', handleOutsideClick)
    document.addEventListener('touchstart', handleOutsideTouch)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      document.removeEventListener('click', handleOutsideClick)
      document.removeEventListener('touchstart', handleOutsideTouch)
    }
  }, [isMobile, showInfoBoxMobile])

  return (
    <span className={styles.wrapper} ref={wrapperRef} data-mobile={isMobile} data-show-infobox={isMobile && showInfoBoxMobile}>
  <div 
    className={`${containerClasses} ${isHunterOfTheMonthContribution ? styles.hunterOfTheMonthContribution : ''}`}
    title={bannerInfo ? bannerInfo.fullText : undefined}
  >
    {/* Shortened Badge Text ("SW24"), Full Tooltip on Hover */}
    {bannerInfo && (
      <span 
        className={`${styles.shinyWarsBanner} ${styles[`sw${bannerInfo.year}`]} ${isCostumed ? styles.shinyWarsBannerWithCostume : ''}`}
        title={bannerInfo.fullText}
      >
        {bannerInfo.shortText}
      </span>
    )}

    {icons}
    
    <img
      src={costumeSpritePath || shinyGifPath}
      alt={shiny.Pokemon}
      /* Hovering the GIF displays full banner name */
      title={shiny.Costumed?.toLowerCase() === 'yes' ? t('shinyShowcase.costumedPokemon') : bannerInfo ? bannerInfo.fullText : shiny.Pokemon}
      className={`${styles.shinyGif} ${costumeSpritePath && loadedCostumeSpritePath === costumeSpritePath ? styles.costumeSprite : ''} ${isSold ? styles.soldPokemon : ''} ${styles.clickable}`}
      width="80"
      height="80"
      loading="lazy"
      onLoad={handleGifLoad}
      onError={handleGifError}
      onClick={handleGifClick}
      onTouchEnd={handleGifTouchEnd}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          navigate(`/pokemon/${getBasePokemonName(shiny.Pokemon).toLowerCase()}`)
        }
      }}
    />
  </div>
  <InfoBox
    shiny={shiny}
    points={points}
    customText={infoText}
    localizeDates={localizeDates}
    showOnMobile={isMobile && showInfoBoxMobile}
    hunterOfTheMonthContribution={isHunterOfTheMonthContribution}
  />
</span>
  )
}

export default memo(ShinyItem)
