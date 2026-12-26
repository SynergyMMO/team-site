import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { getAssetUrl } from '../../utils/assets'
import { getBattleCostumePath, getFollowerCostumePath, getCostumeIconPath, hasCostumeGenders } from '../../utils/costumeSprites'
import costumesData from '../../data/costumes.json'
import styles from './CostumeViewer.module.css'

const FOLLOWER_DIRECTIONS = [
  { key: 'front', position: '0%' },
  { key: 'back', position: '100%' },
  { key: 'left', position: '33.333333%' },
  { key: 'right', position: '66.666667%' },
]

export default function CostumeViewer() {
  const { t } = useTranslation()
  useDocumentHead({
    title: 'Costume Viewer - Team Synergy',
    description: 'Browse PokeMMO costume battle sprites, follower sprites and monster icons in normal and shiny variants.',
    canonicalPath: '/costume-viewer',
    robots: 'index, follow',
  })

  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isBackSprite, setIsBackSprite] = useState(false)
  const [isShiny, setIsShiny] = useState(false)
  const [gender, setGender] = useState('f')
  const costume = costumesData[selectedIndex]
  const options = { back: isBackSprite, shiny: isShiny, gender }
  const moveSelection = (step) => setSelectedIndex(index => (index + step + costumesData.length) % costumesData.length)

  return (
    <div className={styles.container}>
      <header className={styles.pageHeader}>
        <h1>{t('costumeViewer.title')}</h1>
        <p>{t('costumeViewer.subtitle', { defaultValue: 'Explore battle sprites, followers and icons in every available style.' })}</p>
      </header>

      <div className={styles.layout}>
        <section className={styles.catalog} aria-label={t('costumeViewer.choose', { defaultValue: 'Choose a Pokémon' })}>
          <h2>{t('costumeViewer.choose', { defaultValue: 'Choose a Pokémon' })}</h2>
          <div className={styles.costumesGrid}>
            {costumesData.map((item, index) => (
              <button
                type="button"
                key={item.id}
                className={`${styles.costumeItem} ${selectedIndex === index ? styles.active : ''}`}
                onClick={() => setSelectedIndex(index)}
                aria-pressed={selectedIndex === index}
              >
                <img src={getAssetUrl(getBattleCostumePath(item))} alt="" loading="lazy" />
                <span>{item.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.viewer} aria-label={costume.name}>
          <header className={styles.viewerHeader}>
            <div>
              <span className={styles.dexNumber}>#{String(costume.dexNumber).padStart(3, '0')}</span>
              <h2>{costume.name}</h2>
              <p>{costume.costume}</p>
            </div>
            <div className={styles.navigation}>
              <button type="button" onClick={() => moveSelection(-1)}>{t('common.previous')}</button>
              <button type="button" onClick={() => moveSelection(1)}>{t('common.next')}</button>
            </div>
          </header>

          <div className={styles.controls}>
            <label>
              <input type="checkbox" checked={isShiny} onChange={event => setIsShiny(event.target.checked)} />
              {t('costumeViewer.shiny', { defaultValue: 'Shiny' })}
            </label>
            <label>
              <input type="checkbox" checked={isBackSprite} onChange={event => setIsBackSprite(event.target.checked)} />
              {t('costumeViewer.battleBack', { defaultValue: 'Show battle back sprite' })}
            </label>
            {hasCostumeGenders(costume) && (
              <label className={styles.genderControl}>
                {t('costumeViewer.gender', { defaultValue: 'Gender' })}
                <span>{t('costumeViewer.female', { defaultValue: 'Female' })}</span>
                <input type="checkbox" role="switch" checked={gender === 'm'} onChange={event => setGender(event.target.checked ? 'm' : 'f')} aria-label={t('costumeViewer.male', { defaultValue: 'Male' })} />
                <span>{t('costumeViewer.male', { defaultValue: 'Male' })}</span>
              </label>
            )}
          </div>

          <div className={styles.previews}>
            <div className={`${styles.preview} ${styles.battlePreview}`}>
              <h3>{t('costumeViewer.battleSprite', { defaultValue: 'Battle sprite' })}</h3>
              <div className={styles.battleImage}>
                <img src={getAssetUrl(getBattleCostumePath(costume, options))} alt={`${costume.name} ${isShiny ? 'shiny' : 'normal'} ${isBackSprite ? 'back' : 'front'} battle sprite`} />
              </div>
            </div>
            <div className={`${styles.preview} ${styles.detailsPreview}`}>
              <h3>{t('costumeViewer.monsterIcon', { defaultValue: 'Monster icon' })}</h3>
              <img className={styles.iconImage} src={getAssetUrl(getCostumeIconPath(costume, options))} alt={`${costume.name} ${isShiny ? 'shiny' : 'normal'} monster icon`} />
              <div className={styles.followerPreview}>
                <h3>{t('costumeViewer.followerSprites', { defaultValue: 'Follower sprites' })}</h3>
                <div className={styles.followerDirections}>
                  {FOLLOWER_DIRECTIONS.map(direction => (
                    <div key={direction.key} className={styles.followerDirection}>
                      <div
                        className={styles.followerImage}
                        style={{
                          backgroundImage: `url("${getAssetUrl(getFollowerCostumePath(costume, options))}")`,
                          backgroundPositionY: direction.position,
                        }}
                        role="img"
                        aria-label={`${costume.name} ${t(`costumeViewer.${direction.key}`, { defaultValue: direction.key })} ${t('costumeViewer.followerSprite', { defaultValue: 'follower sprite' })}`}
                      />
                      <span>{t(`costumeViewer.${direction.key}`, { defaultValue: direction.key })}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
