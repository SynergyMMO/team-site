import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import { getAssetUrl } from '../../utils/assets'
import particlesData from '../../data/particles.json'
import styles from './ParticleViewer.module.css'

export default function ParticleViewer() {
  const { t } = useTranslation()
  useDocumentHead({
    title: 'Particle Viewer - Team Synergy',
    description: 'Watch in-game particle effects from PokeMMO. View all available particles including shiny effects and special animations.',
    canonicalPath: '/particle-viewer',
    robots: 'index, follow',
  })

  const [selectedParticle, setSelectedParticle] = useState(particlesData[0])
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const videoRef = useRef(null)

  const getParticleVideoUrl = (name) =>
    getAssetUrl(`images/particles/${name}.mp4`)

  const getAdjacentVideoUrls = () => {
    if (!selectedParticle) {
      return []
    }

    const currentIndex = particlesData.findIndex(
      (particle) => particle.name === selectedParticle.name,
    )
    const prevIndex = currentIndex === 0 ? particlesData.length - 1 : currentIndex - 1
    const nextIndex = currentIndex === particlesData.length - 1 ? 0 : currentIndex + 1

    return [
      getParticleVideoUrl(particlesData[prevIndex].name),
      getParticleVideoUrl(particlesData[nextIndex].name),
    ]
  }

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed
    }
  }, [playbackSpeed, selectedParticle])

  useEffect(() => {
    if (!videoRef.current) {
      return
    }

    videoRef.current.pause()
    videoRef.current.currentTime = 0
    videoRef.current.load()

    const playPromise = videoRef.current.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {})
    }
  }, [selectedParticle])

  useEffect(() => {
    const preloadSources = getAdjacentVideoUrls()
    if (preloadSources.length === 0) {
      return
    }

    const links = preloadSources.map((href) => {
      const link = document.createElement('link')
      link.rel = 'preload'
      link.as = 'video'
      link.href = href
      link.type = 'video/mp4'
      document.head.appendChild(link)
      return link
    })

    return () => {
      links.forEach((link) => {
        if (link.parentNode) {
          link.parentNode.removeChild(link)
        }
      })
    }
  }, [selectedParticle])

  const handlePlayVideo = (particle) => {
    setSelectedParticle(particle)
  }

  const selectAdjacentParticle = (direction) => {
    const currentIndex = particlesData.findIndex(
      (particle) => particle.name === selectedParticle.name,
    )
    const nextIndex = (currentIndex + direction + particlesData.length) % particlesData.length
    handlePlayVideo(particlesData[nextIndex])
  }

  return (
    <div className={styles.container}>
      <header className={styles.pageHeader}>
        <h1>{t('particleViewer.title')}</h1>
        <p>Explore in-game particle effects from PokeMMO. Select a particle to view its animation.</p>
      </header>

      <div className={styles.creditBanner}>
        <p>Special thanks to Dracula for helping me record the particles.</p>
        <p>Special thanks to Coffee (IGN Evolution) for lending us the Pokemon!</p>
      </div>

      <div className={styles.legend} role="note">
        <div className={styles.legendItem}>
          <img
            src={getAssetUrl('images/Shiny Showcase/egg.png')}
            alt="Breed Only"
            className={styles.legendIcon}
          />
          <span>Breed Only - Only obtainable through breeding</span>
        </div>
      </div>

      <div className={styles.layout}>
        <section className={styles.catalog} aria-labelledby="particle-list-heading">
          <h2 id="particle-list-heading">
            Available Particles <span>{particlesData.length}</span>
          </h2>
          <div className={styles.particlesGrid}>
            {particlesData.map((particle) => (
              <button
                key={particle.name}
                type="button"
                className={`${styles.particleItem} ${
                  selectedParticle?.name === particle.name ? styles.active : ''
                }`}
                onClick={() => handlePlayVideo(particle)}
                aria-pressed={selectedParticle?.name === particle.name}
              >
                <span className={styles.iconContainer}>
                  {particle.icon && (
                    <img
                      src={getAssetUrl(`images/particles_icon/${particle.icon}`)}
                      alt=""
                      className={styles.particleIcon}
                      loading="lazy"
                    />
                  )}
                  {particle.breed && (
                    <img
                      src={getAssetUrl('images/Shiny Showcase/egg.png')}
                      alt=""
                      className={styles.breedIcon}
                    />
                  )}
                </span>
                <span className={styles.particleName}>{particle.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.viewer} aria-label={`${selectedParticle.name} particle animation`}>
          <header className={styles.viewerHeader}>
            <div>
              <span className={styles.viewerEyebrow}>
                Particle {particlesData.findIndex((particle) => particle.name === selectedParticle.name) + 1} of {particlesData.length}
              </span>
              <h2>{selectedParticle.name}</h2>
              <p>{selectedParticle.description}</p>
            </div>
            <div className={styles.navigation}>
              <button type="button" onClick={() => selectAdjacentParticle(-1)}>
                {t('common.previous')}
              </button>
              <button type="button" onClick={() => selectAdjacentParticle(1)}>
                {t('common.next')}
              </button>
            </div>
          </header>

          <div className={styles.animationPreview}>
            {selectedParticle.broken ? (
              <div className={styles.brokenNotice}>
                This particle is currently broken in game and does not display correctly.
              </div>
            ) : (
              <video
                key={selectedParticle.name}
                ref={videoRef}
                src={getParticleVideoUrl(selectedParticle.name)}
                controls
                autoPlay
                muted
                loop
                preload="metadata"
                playsInline
              >
                Your browser does not support the video tag.
              </video>
            )}
          </div>

          <div className={styles.speedControls} aria-label="Playback speed">
            <span className={styles.speedLabel}>Playback speed</span>
            {[0.5, 0.75, 1, 1.5, 2].map((speed) => (
              <button
                key={speed}
                className={`${styles.speedButton} ${playbackSpeed === speed ? styles.speedButtonActive : ''}`}
                onClick={() => setPlaybackSpeed(speed)}
                type="button"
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
