import { Link } from 'react-router-dom'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { useTranslation } from 'react-i18next'
import encounterPercents from '../../data/encounter_percents.json'
import styles from './Credits.module.css'

const SITE_CREATORS = ['Hyper', 'Mitchell']
const SITE_MODERATORS = [
  'Hyper', 'Zempex', 'ItsTurn', 'BaldBabyBat', 'Kaidono', 'Mitchell',
  'Strength', 'Ezra', 'Sheepie', 'Stratahgy', 'Bloom', 'Russoto',
  'ApparentlyAustin', 'Fastest', 'MiroMMO', 'MrBluestacks'
]
const TRANSLATION_HELPERS = {
  Portuguese: ['caSS'],
  Spanish: ['Faia'],
  Chinese: ['BlankOD']
}

function getRouteFinderCredits(data) {
  const credits = []
  const seen = new Set()

  const visit = (value) => {
    if (!value || typeof value !== 'object') return

    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }

    if (typeof value.credit === 'string') {
      value.credit.split(',').map(name => name.trim()).filter(Boolean).forEach(name => {
        const key = name.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          credits.push(name)
        }
      })
    }

    Object.values(value).forEach(visit)
  }

  visit(data)
  return credits
}

const ROUTE_FINDER_CREDITS = getRouteFinderCredits(encounterPercents)

function CreditList({ names }) {
  return (
    <ul className={styles.nameList}>
      {names.map(name => <li key={name}>{name}</li>)}
    </ul>
  )
}

function TranslationHelpersList({ helpers }) {
  return (
    <ul className={styles.nameList}>
      {Object.entries(helpers).map(([language, names]) => (
        <li key={language}>
          <strong>{language}:</strong> {names.join(', ')}
        </li>
      ))}
    </ul>
  )
}

export default function Credits() {
  const { t } = useTranslation()
  useDocumentHead({
    title: 'Credits',
    description: 'Meet the creators, Route Finder contributors, and moderators behind Team Synergy.',
    canonicalPath: '/credits/',
    breadcrumbs: [
      { name: t('navigation.home'), url: '/' },
      { name: t('credits.title'), url: '/credits/' }
    ]
  })

  return (
    <div className={styles.container}>
            <section className={`${styles.creditSection} ${styles.termsSection}`}>
        <h2>{t('credits.termsOfUse')}</h2>
        <p className={styles.termsUpdated}>Last updated September 29, 2026</p>

        <section>
                <h3>1. {t('credits.terms.ownership')}</h3>
                <p>{t('credits.terms.ownership1')}</p>
                <p>{t('credits.terms.ownership2')}</p>
                <p>{t('credits.terms.ownership3')}</p>
                <p>{t('credits.terms.ownership4')}</p>
                <p>{t('credits.terms.ownership5')}</p>
                <p>{t('credits.terms.ownership6')}</p>
        </section>
        <section>
                <h3>7. {t('credits.terms.contact')}</h3>
                <p>{t('credits.terms.contact1')}</p>
                <p>{t('credits.terms.contact2')}</p>
        </section>
      </section>
      <h1>{t('credits.title')}</h1>

      <section className={styles.creditSection}>
        <h2>{t('credits.siteCreators')}</h2>
        <CreditList names={SITE_CREATORS} />
      </section>

      <section className={styles.creditSection}>
        <h2>{t('credits.siteModerators')}</h2>
        <CreditList names={SITE_MODERATORS} />
      </section>

      <section className={styles.creditSection}>
        <h2>{t('credits.translationHelpers')}</h2>
        <TranslationHelpersList helpers={TRANSLATION_HELPERS} />
      </section>

      <section className={styles.creditSection}>
        <h2>{t('credits.routeFinderProject')}</h2>
        <CreditList names={ROUTE_FINDER_CREDITS} />
      </section>
      <Link to="/" className={styles.backLink}>{t('common.backToHome')}</Link>
    </div>
    
  )
}