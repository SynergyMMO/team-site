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

  if (language === 'es') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="40" fill="#C60B1E" />
        <rect y="10" width="60" height="20" fill="#FFC400" />
        <rect width="60" height="40" fill="none" stroke="#C60B1E" strokeWidth="1" />
      </svg>
    )
  }

  if (language === 'de') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="13.33" fill="#000" />
        <rect y="13.33" width="60" height="13.33" fill="#D00" />
        <rect y="26.66" width="60" height="13.34" fill="#FFCE00" />
      </svg>
    )
  }

  if (language === 'fr') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="20" height="40" fill="#002395" />
        <rect x="20" width="20" height="40" fill="#fff" />
        <rect x="40" width="20" height="40" fill="#ED2939" />
      </svg>
    )
  }

  if (language === 'ja') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="40" fill="#fff" stroke="#999" strokeWidth="1" />
        <circle cx="30" cy="20" r="12" fill="#BC002D" />
      </svg>
    )
  }

  if (language === 'zh-Hans') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="40" fill="#DE2910" />
        <polygon points="30,10 35,25 50,25 38,34 43,49 30,40 17,49 22,34 10,25 25,25" fill="#FFDE00" />
      </svg>
    )
  }

  if (language === 'hi') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="13.33" fill="#FF9933" />
        <rect y="13.33" width="60" height="13.33" fill="#FFFFFF" />
        <rect y="26.66" width="60" height="13.34" fill="#138808" />
        <circle cx="30" cy="20" r="4" fill="#000080" />
      </svg>
    )
  }

  if (language === 'it') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="20" height="40" fill="#009246" />
        <rect x="20" width="20" height="40" fill="#FFFFFF" />
        <rect x="40" width="20" height="40" fill="#CE2B37" />
      </svg>
    )
  }

  if (language === 'ko') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="40" fill="#C60C30" />
        <circle cx="30" cy="20" r="10" fill="#003478" />
        <circle cx="30" cy="20" r="6" fill="#C60C30" />
        <line x1="30" y1="20" x2="30" y2="10" stroke="#003478" strokeWidth="1.5" />
      </svg>
    )
  }

  if (language === 'ar') {
    return (
      <svg className={styles.languageFlag} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
        <rect width="60" height="40" fill="#CE1126" />
        <rect y="10" width="60" height="20" fill="#007A5E" />
        <polygon points="15,20 20,15 25,20 20,25" fill="#FFFFFF" />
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
  const resolvedLang = i18n.resolvedLanguage || 'en'
  const language = resolvedLang === 'zh-Hans' ? 'zh-Hans' : resolvedLang?.startsWith('pt') ? 'pt' : resolvedLang?.startsWith('es') ? 'es' : resolvedLang?.startsWith('de') ? 'de' : resolvedLang?.startsWith('fr') ? 'fr' : resolvedLang?.startsWith('ja') ? 'ja' : resolvedLang?.startsWith('hi') ? 'hi' : resolvedLang?.startsWith('it') ? 'it' : resolvedLang?.startsWith('ko') ? 'ko' : resolvedLang?.startsWith('ar') ? 'ar' : resolvedLang?.startsWith('zh') ? 'zh-Hans' : 'en'
  const [isOpen, setIsOpen] = useState(false)
  const languages = [
    { code: 'en', label: 'English' },
    { code: 'de', label: 'Deutsch' },
    { code: 'es', label: 'Español' },
    { code: 'fr', label: 'Français' },
    { code: 'ja', label: '日本語' },
    { code: 'pt', label: 'Português (Brasil)' },
    { code: 'zh-Hans', label: '中文 (简体)' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'it', label: 'Italiano' },
    { code: 'ko', label: '한국어' },
    { code: 'ar', label: 'العربية' },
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
