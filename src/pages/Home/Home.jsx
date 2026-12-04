import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import RoamingLegendaries from '../../components/RoamingLegendaries/RoamingLegendaries'
import LanguageSwitcher from '../../components/LanguageSwitcher/LanguageSwitcher'
import { getAssetUrl } from '../../utils/assets'
import styles from './Home.module.css'
import { useInGameClock } from '../../hooks/useInGameClock'
import { useTranslation } from 'react-i18next'
import changelogData from '../../data/changelog.json'
const IN_GAME_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_OFFSET = 5;

function InGameClockDisplay() {
  const { t } = useTranslation()
  const state = useInGameClock(DAY_OFFSET, IN_GAME_DAYS);

  const timeStr = `${String(state.hours).padStart(2,'0')}:${String(state.mins).padStart(2,'0')}`;
  const realMins = state.realMinsLeft;
  const countdownStr = realMins >= 60
    ? `${Math.floor(realMins / 60)}h ${realMins % 60}m`
    : `${realMins}m`;
  
  const translatedDay = t(`common.${state.day.toLowerCase()}`, { defaultValue: state.day });
  
  return (
    <div className={styles.clockContainer}>
      <div className={styles.clockMain}>
        <div className={styles.clockTime}>{timeStr}</div>
        <div className={styles.clockDetails}>
          <span className={styles.clockDay}>{translatedDay}</span>
          <span className={styles.clockDay}>{t(`common.${String(state.season).toLowerCase()}`, { defaultValue: state.season })}</span>
          <span className={`${styles.clockPeriod} ${styles[`period${state.period}`]}`}>{t(`common.${String(state.period).toLowerCase()}`, { defaultValue: state.period })}</span>
          <span className={styles.clockCountdown}>{countdownStr} {t('home.untilNextPeriod')}</span>
        </div>
      </div>
      <div className={styles.clockButtonRow}>
        <Link to="/time-display/" className={styles.clockButton}>
          {t('home.viewInGameTimeTable')}
        </Link>
      </div>
    </div>
  );
}

function ChangelogEntry({ entry, t }) {
  return (
    <div className={styles.changelogEntry}>
      <h3>{entry.dateDisplay}</h3>
      <ul>
        {entry.items.map((item, idx) => (
          <li key={idx}>
            <strong>{t(item.titleKey)}</strong> - {t(item.descriptionKey)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Home() {
  const { t } = useTranslation()
  useDocumentHead({
    title: 'Team Synergy - PokeMMO Shiny Hunting Community',
    description: 'Team Synergy is the ultimate PokeMMO shiny hunting community. Browse 140+ player shiny collections, track completion with our Pokédex, watch live Twitch streamers, and join competitions.',
    canonicalPath: '/',
    robots: 'index, follow, max-image-preview:large',
  })

  return (
    <div className={styles.container}>
      <LanguageSwitcher variant="homepage" />
      <h1 className="seo-optimized">
        {t('home.title')}
      </h1>
      
      <p className="seo-intro">
        {t('home.heroDescription')}
      </p>

      <img src={getAssetUrl('images/pagebreak.png')} alt="" className="pagebreak" />

      <RoamingLegendaries />

      <InGameClockDisplay />

      <img src={getAssetUrl('images/pagebreak.png')} alt="" className="pagebreak" />

      <section className={styles.featuresSection}>
        <h2>{t('home.welcome')}</h2>
        <img
          src={getAssetUrl('images/teamsyn.gif')}
          alt="Team Synergy"
          className={styles.teamSynGif}
        />
        <p>
          {t('home.about')}
        </p>
        <p>
          {t('home.communityDescription')}
        </p>
        <p>
          {t('home.thrivingCommunity')}
        </p>

        <div className={styles.featuresGrid}>
          <Link to="/shiny-showcase/" className={styles.featureCard}>
            <div className={styles.featureIcon}>
              <img src="https://img.pokemondb.net/sprites/black-white/anim/shiny/reuniclus.gif" alt="Reuniclus" />
            </div>
            <h3>{t('navigation.shinyShowcase')}</h3>
            <p>{t('home.showcaseCard')}</p>
          </Link>

          <Link to="/pokedex/" className={styles.featureCard}>
            <div className={styles.featureIcon}>
              <img src="https://img.pokemondb.net/sprites/black-white/anim/shiny/pikachu.gif" alt="Pikachu" />
            </div>
            <h3>{t('navigation.pokedex')}</h3>
            <p>{t('home.pokedexCard')}</p>
          </Link>

          <Link to="/streamers/" className={styles.featureCard}>
            <div className={styles.featureIcon}>
              <img src="https://img.pokemondb.net/sprites/black-white/anim/shiny/rotom.gif" alt="Rotom" />
            </div>
            <h3>{t('navigation.streamers')}</h3>
            <p>{t('home.streamersCard')}</p>
          </Link>

          <Link to="/resources/" className={styles.featureCard}>
            <div className={styles.featureIcon}>
              <img src="https://img.pokemondb.net/sprites/black-white/anim/shiny/porygon.gif" alt="Porygon" />
            </div>
            <h3>{t('navigation.resources')}</h3>
            <p>{t('home.resourcesCard')}</p>
          </Link>

          <Link to="/safari-zones/" className={styles.featureCard}>
            <div className={styles.featureIcon}>
              <img src="https://img.pokemondb.net/sprites/black-white/anim/shiny/riolu.gif" alt="Riolu" />
            </div>
            <h3>{t('navigation.safariZones')}</h3>
            <p>{t('home.safariZonesCard')}</p>
          </Link>

          <Link to="/roaming-legendaries/" className={styles.featureCard}>
            <div className={styles.featureIcon}>
              <img src="https://img.pokemondb.net/sprites/black-white/anim/shiny/suicune.gif" alt="Suicune" />
            </div>
            <h3>{t('navigation.roamingLegendRoutes')}</h3>
            <p>{t('home.roamingLegendariesCard')}</p>
          </Link>
        </div>
      </section>
      <img src={getAssetUrl('images/pagebreak.png')} alt="" className="pagebreak" />

      <section className={styles.applySection}>
        <h2>{t('home.howToApply')}</h2>
        <p>
          {t('home.applicationIntro')}
        </p>
        <h3>{t('home.requirements')}</h3>
        <ul>
          <li><strong>{t('home.age')}</strong> 18+</li>
          <li><strong>{t('home.allRegionsCompleted')}</strong></li>
          <li><strong>{t('home.minimumPlaytime')}</strong></li>
          <li><strong>{t('home.minimumShinies')}</strong></li>
        </ul>
        <h3>{t('home.howToApply')}</h3>
        <ol>
          <li><a href="https://discord.gg/2BEUq6fWAj" target="_blank" rel="noopener noreferrer">{t('home.joinDiscord')}</a></li>
          <li>{t('home.checkApplications')}</li>
          <li>{t('home.fillApplication')}</li>
          <li>{t('home.staffReview')}</li>
        </ol>
        <p>
          {t('home.applicationClosing')}
        </p>
      </section>

      <img src={getAssetUrl('images/pagebreak.png')} alt="" className="pagebreak" />

      <section className={styles.creditsSection}>
        <h2>{t('navigation.credits')}</h2>
        <h3>{t('credits.siteCreators')}</h3>
        <p>Hyper &amp; Mitchell</p>
        <Link to="/credits/" className={styles.creditsLink}>{t('home.viewCredits')}</Link>
      </section>

      <img src={getAssetUrl('images/pagebreak.png')} alt="" className="pagebreak" />

      <section className={styles.changelogSection}>
        <h2>{t('home.changelog')}</h2>
        <div className={styles.changelog}>
          {changelogData.entries.map((entry) => (
            <ChangelogEntry key={entry.dateDisplay} entry={entry} t={t} />
          ))}
        </div>
        <div className={styles.metadata}>
          <p><strong>Last Updated:</strong> April 20, 2026</p>
          <p><strong>Contact:</strong> oHypers on Discord</p>
        </div>
      </section>
    </div>
  )
}
