import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import pt from './locales/pt.json'

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      pt: { translation: pt },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'pt'],
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'team-site-language',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  })

if (typeof document !== 'undefined') {
  const updateDocumentLanguage = (language) => {
    document.documentElement.lang = language.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
  }

  updateDocumentLanguage(i18n.resolvedLanguage || i18n.language || 'en')
  i18n.on('languageChanged', updateDocumentLanguage)
}

export default i18n
