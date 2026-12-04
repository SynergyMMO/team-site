import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getSupportedBrowserLanguage } from './browserLanguage'
import styles from './LanguagePrompt.module.css'

export default function LanguagePrompt() {
  const { i18n } = useTranslation()
  const [language, setLanguage] = useState(null)
  const dialogRef = useRef(null)

  useEffect(() => {
    try {
      if (window.localStorage.getItem('team-site-language')) return
    } catch (error) {
      console.warn('Failed to read language preference:', error)
    }

    const detected = getSupportedBrowserLanguage(navigator.language, i18n.options.supportedLngs)
    if (detected && detected !== 'en') {
      setLanguage(detected)
    } else {
      void i18n.changeLanguage('en')
    }
  }, [i18n])

  useEffect(() => {
    if (language) dialogRef.current?.showModal()
  }, [language])

  if (!language) return null

  const english = i18n.getFixedT('en')
  const translated = i18n.getFixedT(language)
  const chooseLanguage = (choice) => {
    void i18n.changeLanguage(choice)
    setLanguage(null)
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="language-prompt-title"
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="language-prompt-title" lang={language} dir="auto">{translated('languagePrompt.title')}</h2>
      <p className={styles.translation} lang="en">{english('languagePrompt.title')}</p>
      <div className={styles.actions}>
        <button type="button" onClick={() => chooseLanguage(language)}>
          <span lang={language} dir="auto">{translated('languagePrompt.switch')}</span>
          <span className={styles.translation} lang="en">{english('languagePrompt.switch')}</span>
        </button>
        <button type="button" onClick={() => chooseLanguage('en')}>
          <span lang={language} dir="auto">{translated('languagePrompt.remain')}</span>
          <span className={styles.translation} lang="en">{english('languagePrompt.remain')}</span>
        </button>
      </div>
      <p className={styles.hint} lang={language} dir={language === 'ar' ? 'rtl' : 'auto'}>{translated('languagePrompt.hint')}</p>
      <p className={`${styles.hint} ${styles.translation}`} lang="en">{english('languagePrompt.hint')}</p>
    </dialog>
  )
}
