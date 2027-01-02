import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getAssetUrl } from '../../utils/assets'
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher'
import styles from './Navbar.module.css'

const NAV_ITEMS = [
  { to: '/', labelKey: 'navigation.home' },
    {
    labelKey: 'navigation.teamSynergy',
    submenu: [
      { to: '/shiny-showcase/', labelKey: 'navigation.shinyShowcase' },
      { to: '/shotm/', labelKey: 'navigation.shotm' },
      { to: '/team-statistics/', labelKey: 'navigation.teamStatistics' },
      { to: '/streamers/', labelKey: 'navigation.streamers' },
      { to: '/trophy-board/', labelKey: 'navigation.trophyBoard' },
      { to: '/bounties/', labelKey: 'navigation.bounties' },
      { to: '/events/', labelKey: 'navigation.events' },
      { to: '/dex-helper/', labelKey: 'navigation.dexHelper' },
      //{ to: '/official-shiny-wars-planner/', label: 'Official Shiny Wars Planner' },
      { to: '/shiny-war-2025/', labelKey: 'navigation.officialShinyWars2025' },
      { to: '/synergy-2026-shiny-wars/', labelKey: 'navigation.officialShinyWars2026' },
      { to: '/synergy-shiny-war-2026/', labelKey: 'navigation.teamShinyWar2026' },
    ]
  },
  { to: '/pokedex/', labelKey: 'navigation.pokedex' },
  { to: '/safari-zones/', labelKey: 'navigation.safariZones' },
  //{ to: '/altering-cave-rotations/', label: 'Altering Cave' },
  { to: '/region-maps/', labelKey: 'navigation.regionMaps' },
  { to: '/official-event-calendar/', labelKey: 'navigation.officialEventCalendar' },
  { to: '/catching-calculator/', labelKey: 'navigation.catchingCalculator' },
  { to: '/hunt-planner/', labelKey: 'navigation.huntPlanner' },
  {
    labelKey: 'navigation.tools',
    submenu: [
      { to: '/counter-generator/', labelKey: 'navigation.encounterCounterGenerator' },
      { to: '/egg-move-calculator/', labelKey: 'navigation.eggMoveCalculator' },
      { to: '/player-card-generator/', labelKey: 'navigation.playerCardGenerator' },
      { to: '/random-pokemon-generator/', labelKey: 'navigation.randomPokemonGenerator' },
      { to: '/roaming-legend-routes/', labelKey: 'navigation.roamingLegendRoutes' },
      { to: '/shiny-odds/', labelKey: 'navigation.shinyOdds' },
      { to: '/sprite-recolour/', labelKey: 'navigation.spriteRecolour' },
      { to: '/particle-viewer/', labelKey: 'navigation.particleViewer' },
      { to: '/ball-animation-viewer/', labelKey: 'navigation.ballAnimations' },
      { to: '/costume-viewer/', labelKey: 'navigation.costumeViewer' },
      { to: '/cosmetic-viewer/', labelKey: 'navigation.cosmeticViewer' },
    ]
  },
  { to: '/themes/', labelKey: 'navigation.themes' },
  { to: '/resources/', labelKey: 'navigation.resources' },
]

export default function Navbar() {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState(null)

  const handleLinkClick = () => {
    setMenuOpen(false)
  }

  return (
    <nav className={styles.nav}>
      {/* Hamburger button for mobile */}
      <button
        className={styles.hamburger}
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={t('accessibility.toggleMenu')}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* Desktop navigation */}
      <ul className={styles.list}>
        {NAV_ITEMS.map(item => (
          <li 
            key={item.labelKey}
            className={item.submenu ? styles.dropdownContainer : ''}
            onMouseEnter={() => item.submenu && setOpenDropdown(item.labelKey)}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            {item.submenu ? (
              <>
                <button className={`${styles.link} ${styles.dropdownToggle}`}>
                  {t(item.labelKey)}
                  <span className={styles.dropdownArrow}>▼</span>
                </button>
                <ul className={`${styles.dropdown} ${openDropdown === item.labelKey ? styles.dropdownOpen : ''}`}>
                  {item.submenu.map(subitem => (
                    <li key={subitem.labelKey}>
                      <NavLink
                        to={subitem.to}
                        className={({ isActive }) =>
                          `${styles.dropdownLink} ${isActive ? styles.dropdownActive : ''}`
                        }
                      >
                        {t(subitem.labelKey)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `${styles.link} ${isActive ? styles.active : ''}`
                }
              >
                {t(item.labelKey)}
              </NavLink>
            )}
          </li>
        ))}
      </ul>

      <div className={styles.navRightSection}>
        <LanguageSwitcher />
        <NavLink
          to="/credits/"
          className={({ isActive }) => `${styles.infoLink} ${isActive ? styles.infoActive : ''}`}
          aria-label={t('navigation.credits')}
          title={t('navigation.credits')}
        >
          i
        </NavLink>

        {/* Discord icon for desktop */}
        <a
          href="https://discord.gg/2BEUq6fWAj"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.discordLink}
        >
          <img src={getAssetUrl('images/discord.png')} alt="Discord" width="42" height="42" />
        </a>
      </div>

      {/* Mobile menu overlay */}
      <div
        className={`${styles.overlay} ${menuOpen ? styles.overlayOpen : ''}`}
        onClick={() => setMenuOpen(false)}
      />
      <div className={`${styles.mobileMenu} ${menuOpen ? styles.mobileMenuOpen : ''}`}>
        {NAV_ITEMS.map(item => (
          <div key={item.labelKey}>
            {item.submenu ? (
              <>
                <button
                  className={`${styles.mobileDropdownToggle} ${openDropdown === item.labelKey ? styles.mobileDropdownOpen : ''}`}
                  onClick={() => setOpenDropdown(openDropdown === item.labelKey ? null : item.labelKey)}
                >
                  {t(item.labelKey)}
                  <span className={styles.mobileDropdownArrow}>▼</span>
                </button>
                <div className={`${styles.mobileDropdown} ${openDropdown === item.labelKey ? styles.mobileDropdownVisible : ''}`}>
                  {item.submenu.map(subitem => (
                    <NavLink
                      key={subitem.labelKey}
                      to={subitem.to}
                      className={({ isActive }) =>
                        `${styles.mobileDropdownLink} ${isActive ? styles.mobileActive : ''}`
                      }
                      onClick={handleLinkClick}
                    >
                      {t(subitem.labelKey)}
                    </NavLink>
                  ))}
                </div>
              </>
            ) : (
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `${styles.mobileLink} ${isActive ? styles.mobileActive : ''}`
                }
                onClick={handleLinkClick}
              >
                {t(item.labelKey)}
              </NavLink>
            )}
          </div>
        ))}
        <LanguageSwitcher mobile />
        <a
          href="https://discord.gg/2BEUq6fWAj"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.mobileDiscord}
          onClick={handleLinkClick}
        >
          <img src={getAssetUrl('images/discord.png')} alt="Discord" width="32" height="32" />
          {t('navigation.joinDiscord')}
        </a>
        <NavLink
          to="/credits/"
          className={({ isActive }) => `${styles.mobileInfoLink} ${isActive ? styles.mobileActive : ''}`}
          onClick={handleLinkClick}
          aria-label={t('navigation.credits')}
          title={t('navigation.credits')}
        >
          i
        </NavLink>
      </div>
    </nav>
  )
}
