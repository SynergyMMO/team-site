import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './LanguageSwitcher.module.css'

function FlagIcon({ language }) {
  if (language === 'pt') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="40" fill="#009739" />
        <path d="M30 4 56 20 30 36 4 20Z" fill="#FFDF00" />
        <circle cx="30" cy="20" r="9" fill="#002776" />
        <path d="M22 18.5c5-1.6 11.5-.8 16 1.7" fill="none" stroke="#fff" strokeWidth="1.5" />
      </svg>
    )
  }

  return (
    <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#C8102E" strokeWidth="3.5" />
      <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" />
      <path d="M30 0v40M0 20h60" stroke="#C8102E" strokeWidth="7" />
    </svg>
  )
}

export default function LanguageSwitcher({ mobile = false, variant = 'default' }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('pt') ? 'pt' : 'en'
  const [isOpen, setIsOpen] = useState(false)
  const languages = [
    { code: 'en', label: 'English' },
    { code: 'pt', label: 'Português (Brasil)' },
  ]
  const currentLanguage = languages.find(option => option.code === language) || languages[0]
  const switcherRef = useRef(null)
  const triggerRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event) => {
      if (!switcherRef.current?.contains(event.target)) setIsOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  const variantClass = variant === 'homepage' ? styles.homepageVariant : ''

  return (
    <div
      ref={switcherRef}
      className={`${styles.languageSwitcher} ${mobile ? styles.mobileLanguageSwitcher : styles.desktopLanguageSwitcher} ${variantClass}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setIsOpen(false)
          triggerRef.current?.focus()
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={styles.languageTrigger}
        aria-label={`${t('common.language')}: ${currentLanguage.label}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <FlagIcon language={language} />
        <span className={styles.languageArrow} aria-hidden="true">⌄</span>
      </button>
      {isOpen && (
        <ul className={styles.languageOptions} role="menu" aria-label={t('common.language')}>
          {languages.map(option => (
            <li key={option.code} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={language === option.code}
                className={`${styles.languageOption} ${language === option.code ? styles.languageOptionActive : ''}`}
                onClick={() => {
                  setIsOpen(false)
                  void i18n.changeLanguage(option.code)
                }}
              >
                <FlagIcon language={option.code} />
                <span>{option.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
