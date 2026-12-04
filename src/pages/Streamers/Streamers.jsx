import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStreamers } from '../../hooks/useStreamers'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import styles from './Streamers.module.css'

export default function Streamers() {
  const { t } = useTranslation()
  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: t('navigation.streamers'), url: '/streamers' }
  ];

  useDocumentHead({
    title: 'PokeMMO Streamers - Watch Team Synergy Live on Twitch',
    description: 'Watch Team Synergy members stream PokeMMO live on Twitch. Follow active streamers, discover shiny hunts, competitive battles, encounters, and join the PokeMMO streaming community.',
    canonicalPath: '/streamers/',
    breadcrumbs: breadcrumbs
  })
  const { data, isLoading, error } = useStreamers()

  if (isLoading) {
    return (
      <div>
        <h1>
          {t('streamers.heading')}
          <Link to="/admin" className="invisible-link">!</Link>
        </h1>
        <p style={{ textAlign: 'center', fontSize: '1.2rem', color: '#aaa' }}>{t('app.loading')}</p>
      </div>
    )
  }

  if (error) {
  console.error("Error loading streamers:", error)
  return <div className="message">{t('streamers.errorLoading', { error: error.message })}</div>
}


  const { live, offline } = data

  return (
    <div>
      <h1>
        {t('streamers.heading')}
        <Link to="/admin" className="invisible-link">!</Link>
      </h1>

      {live.length > 0 && (
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>{t('streamers.liveStreamers')}</h2>
          <div className={styles.wrapper}>
            {live.map(stream => (
              <a
                key={stream.pokeName}
                href={`https://www.twitch.tv/${stream.twitch_username.toLowerCase()}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.cardLink}
              >
                <div className={`${styles.card} ${styles.live}`}>
                  <img
                    src={stream.profile_image_url}
                    alt={`${stream.twitch_username} thumbnail`}
                    width="256"
                    height="144"
                    loading="lazy"
                  />
                  <p className={styles.playerName}>{stream.pokeName}</p>
                  <p className={styles.streamTitle}>{stream.last_stream_title}</p>
                  <p className={styles.viewerCount}>{t('streamers.viewers', { count: stream.last_viewer_count })}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>{t('streamers.offlineStreamers')}</h2>
        <div className={styles.wrapper}>
          {offline.map(user => (
            <a
              key={user.pokeName}
              href={`https://www.twitch.tv/${user.twitch_username.toLowerCase()}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.cardLink}
            >
              <div className={styles.card}>
                <img
                  src={user.profile_image_url}
                  alt={`${user.twitch_username} profile`}
                  className={styles.offlineProfile}
                  width="120"
                  height="120"
                  loading="lazy"
                />
                <p className={styles.playerName}>{user.pokeName}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}
