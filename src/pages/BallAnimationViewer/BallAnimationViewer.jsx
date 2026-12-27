import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { getAssetUrl } from '../../utils/assets'
import styles from './BallAnimationViewer.module.css'

const BALL_NAMES = [
  'poke',
  'great',
  'ultra',
  'master',
  'cherish',
  'dive',
  'dream',
  'dusk',
  'fast',
  'friend',
  'heal',
  'heavy',
  'level',
  'love',
  'lure',
  'luxury',
  'moon',
  'nest',
  'net',
  'premier',
  'quick',
  'repeat',
  'safari',
  'timer',
]

const BALLS = BALL_NAMES.map((name) => ({
  id: name,
  fileName: `${name}BALL.mp4`,
  iconFileName: `${name}ball.webp`,
  label: `${name === 'poke' ? 'Poké' : name[0].toUpperCase() + name.slice(1)} Ball`,
}))

const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.5, 2]

export default function BallAnimationViewer() {
  const { t } = useTranslation()
  const [selectedBall, setSelectedBall] = useState(BALLS[0])
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const videoRef = useRef(null)

  useDocumentHead({
    title: 'Ball Animation Viewer - Team Synergy',
    description: 'Browse and watch PokeMMO Poké Ball animations, with playback and speed controls.',
    canonicalPath: '/ball-animation-viewer',
    robots: 'index, follow',
  })

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed
    }
  }, [playbackSpeed, selectedBall])

  const selectAdjacentBall = (direction) => {
    const currentIndex = BALLS.findIndex((ball) => ball.id === selectedBall.id)
    const nextIndex = (currentIndex + direction + BALLS.length) % BALLS.length
    setSelectedBall(BALLS[nextIndex])
  }

  return (
    <div className={styles.container}>
      <header className={styles.pageHeader}>
        <h1>{t('navigation.ballAnimations')}</h1>
        <p>Browse and watch all {BALLS.length} available Poké Ball animations.</p>
      </header>

      <div className={styles.creditBanner}>
        Thanks to Mysto for recording the videos and for the idea for this viewer.
      </div>

      <div className={styles.layout}>
        <section className={styles.catalog} aria-labelledby="ball-list-heading">
          <h2 id="ball-list-heading">Available Balls <span>{BALLS.length}</span></h2>
          <div className={styles.ballGrid}>
            {BALLS.map((ball) => (
              <button
                key={ball.id}
                type="button"
                className={`${styles.ballButton} ${selectedBall.id === ball.id ? styles.active : ''}`}
                onClick={() => setSelectedBall(ball)}
                aria-pressed={selectedBall.id === ball.id}
              >
                <span className={styles.ballIconFrame}>
                  {ball.iconFileName && (
                    <img
                      className={styles.ballIcon}
                      src={getAssetUrl(`images/ballanimations/${ball.iconFileName}`)}
                      alt=""
                      loading="lazy"
                    />
                  )}
                </span>
                <span className={styles.ballName}>{ball.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.viewer} aria-label={`${selectedBall.label} animation`}>
          <header className={styles.viewerHeader}>
            <div>
              <span className={styles.viewerEyebrow}>Ball animation</span>
              <h2>{selectedBall.label}</h2>
            </div>
            <div className={styles.navigation}>
              <button type="button" onClick={() => selectAdjacentBall(-1)}>
                {t('common.previous')}
              </button>
              <button type="button" onClick={() => selectAdjacentBall(1)}>
                {t('common.next')}
              </button>
            </div>
          </header>

          <div className={styles.animationPreview}>
            <video
              key={selectedBall.id}
              ref={videoRef}
              src={getAssetUrl(`images/ballanimations/${selectedBall.fileName}`)}
              controls
              autoPlay
              muted
              loop
              preload="metadata"
              playsInline
            >
              Your browser does not support the video tag.
            </video>
          </div>

          <div className={styles.speedControls} aria-label="Playback speed">
            <span>Playback speed</span>
            {PLAYBACK_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                className={playbackSpeed === speed ? styles.speedActive : ''}
                onClick={() => setPlaybackSpeed(speed)}
                aria-pressed={playbackSpeed === speed}
              >
                {speed * 100}%
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
