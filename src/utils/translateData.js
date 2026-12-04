import abilitiesData from '../data/pokemmo_data/abilities-data.json'
import pokemonData from '../data/pokemmo_data/pokemon-data.json'

/**
 * Map i18next language codes to data file language codes
 * i18next uses 'en', 'es', 'pt' but data files might use different codes
 */
const LANGUAGE_CODE_MAP = {
  en: 'en',
  es: 'es',
  pt: 'pt',
  'pt-BR': 'pt',
  de: 'de',
  fr: 'fr',
  ja: 'ja',
  'ja-JP': 'ja',
  ko: 'ko',
  'zh-Hans': 'zh-Hans',
  'zh-Hant': 'zh-Hant',
  it: 'it',
}

/**
 * Get the data file language code from i18next language
 */
export function getDataLanguageCode(i18nLanguage) {
  if (!i18nLanguage) return 'en'
  
  // Direct match first
  if (LANGUAGE_CODE_MAP[i18nLanguage]) {
    return LANGUAGE_CODE_MAP[i18nLanguage]
  }
  
  // Try matching prefix (e.g., 'pt-PT' -> 'pt')
  const prefix = i18nLanguage.split('-')[0]
  if (LANGUAGE_CODE_MAP[prefix]) {
    return LANGUAGE_CODE_MAP[prefix]
  }
  
  return 'en'
}

/**
 * Get translated ability name and effect
 * Falls back to English if translation not found
 */
export function getTranslatedAbility(abilityName, language) {
  if (!abilityName || !abilitiesData) return null
  
  const slugName = abilityName.toLowerCase().replace(/\s+/g, '-')
  const abilityInfo = abilitiesData[slugName]
  
  if (!abilityInfo) return null
  
  const dataLanguage = getDataLanguageCode(language)
  
  // Get translated name and effect, with English fallback
  const translatedName = 
    abilityInfo.name_translations?.[dataLanguage]?.name ||
    abilityInfo.name_translations?.['en']?.name ||
    abilityInfo.name ||
    abilityName

  const translatedEffect = 
    abilityInfo.effect_translations?.[dataLanguage]?.effect ||
    abilityInfo.effect_translations?.['en']?.effect ||
    abilityInfo.effect ||
    ''

  return {
    ...abilityInfo,
    name: translatedName,
    effect: translatedEffect,
  }
}

/**
 * Get translated Pokémon name
 * Falls back to English if translation not found
 */
export function getTranslatedPokemonName(pokemonName, language) {
  if (!pokemonName || !pokemonData) return pokemonName
  
  // Normalize the name to find the Pokemon
  const normalizedName = pokemonName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '')
  const pokemonInfo = pokemonData[normalizedName]
  
  if (!pokemonInfo) return pokemonName
  
  const dataLanguage = getDataLanguageCode(language)
  
  // Get translated name, with English fallback
  const translatedName = 
    pokemonInfo.name_translations?.[dataLanguage]?.name ||
    pokemonInfo.name_translations?.['en']?.name ||
    pokemonInfo.name ||
    pokemonName

  return translatedName
}

/**
 * Get full ability data with translations applied
 */
export function getAbilityWithTranslations(abilityName, language) {
  const translatedAbility = getTranslatedAbility(abilityName, language)
  return translatedAbility
}
