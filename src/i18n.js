import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import de from './locales/de.json'
import es from './locales/es.json'
import fr from './locales/fr.json'
import ja from './locales/ja.json'
import pt from './locales/pt.json'
import zhHans from './locales/zh-Hans.json'
import hi from './locales/hi.json'
import it from './locales/it.json'
import ko from './locales/ko.json'
import ar from './locales/ar.json'
import no from './locales/no.json'

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      de: { translation: de },
      es: { translation: es },
      fr: { translation: fr },
      ja: { translation: ja },
      pt: { translation: pt },
      'zh-Hans': { translation: zhHans },
      hi: { translation: hi },
      it: { translation: it },
      ko: { translation: ko },
      ar: { translation: ar },
      no: { translation: no },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'de', 'es', 'fr', 'ja', 'pt', 'zh-Hans', 'hi', 'it', 'ko', 'ar', 'no'],
    detection: {
      order: ['localStorage'],
      lookupLocalStorage: 'team-site-language',
      caches: [],
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  })

i18n.on('languageChanged', (language) => {
  try {
    window.localStorage.setItem('team-site-language', language)
  } catch (error) {
    console.warn('Failed to save language preference:', error)
  }
})

if (typeof document !== 'undefined') {
  const updateDocumentLanguage = (language) => {
    let langCode = 'en'
    if (language.toLowerCase().startsWith('pt')) {
      langCode = 'pt-BR'
    } else if (language.toLowerCase().startsWith('es')) {
      langCode = 'es'
    } else if (language.toLowerCase().startsWith('de')) {
      langCode = 'de'
    } else if (language.toLowerCase().startsWith('fr')) {
      langCode = 'fr'
    } else if (language.toLowerCase().startsWith('ja')) {
      langCode = 'ja'
    } else if (language.toLowerCase().startsWith('zh')) {
      langCode = 'zh-Hans'
    } else if (language.toLowerCase().startsWith('hi')) {
      langCode = 'hi'
    } else if (language.toLowerCase().startsWith('it')) {
      langCode = 'it'
    } else if (language.toLowerCase().startsWith('ko')) {
      langCode = 'ko'
    } else if (language.toLowerCase().startsWith('ar')) {
      langCode = 'ar'
    } else if (language.toLowerCase().startsWith('no')) {
      langCode = 'no'
    }
    document.documentElement.lang = langCode
  }

  updateDocumentLanguage(i18n.resolvedLanguage || i18n.language || 'en')
  i18n.on('languageChanged', updateDocumentLanguage)
}

export default i18n
