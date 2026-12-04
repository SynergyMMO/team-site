export function getSupportedBrowserLanguage(language, supportedLanguages) {
  if (!language) return null

  const parts = language.toLowerCase().split('-')
  if (parts[0] === 'zh') {
    if (parts.includes('hant') || parts.includes('tw') || parts.includes('hk') || parts.includes('mo')) return null
    return supportedLanguages.includes('zh-Hans') ? 'zh-Hans' : null
  }

  return supportedLanguages.includes(parts[0]) ? parts[0] : null
}
