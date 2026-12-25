import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import i18next from 'i18next'

test('bonus day heading and names resolve to translated strings in every locale', async () => {
  const localesDir = new URL('../../locales/', import.meta.url)
  const files = (await readdir(localesDir)).filter(file => file.endsWith('.json'))
  const keys = ['bonusDaysTitle', 'bonusDays.fishingFriday', 'bonusDays.safariSunday', 'bonusDays.singleSaturdays', 'bonusDays.typeMatchTuesdays', 'scoreFled', 'scoreSold']

  for (const file of files) {
    const language = file.slice(0, -5)
    const translation = JSON.parse(await readFile(new URL(file, localesDir), 'utf8'))
    const i18n = i18next.createInstance()
    await i18n.init({ lng: language, fallbackLng: false, resources: { [language]: { translation } } })

    for (const key of keys) {
      const fullKey = `synergyShinyWar2026.${key}`
      const value = i18n.t(fullKey)
      assert.equal(i18n.exists(fullKey), true, `${language}: missing ${fullKey}`)
      assert.equal(typeof value, 'string', `${language}: ${fullKey} is not a string`)
      assert.notEqual(value, fullKey, `${language}: ${fullKey} did not resolve`)
      assert.doesNotMatch(value, /returned an object instead of string/, `${language}: ${fullKey}`)
    }
  }
})

test('timer strings resolve with the English fallback in every locale', async () => {
  const localesDir = new URL('../../locales/', import.meta.url)
  const files = (await readdir(localesDir)).filter(file => file.endsWith('.json'))
  const english = JSON.parse(await readFile(new URL('en.json', localesDir), 'utf8'))
  const keys = ['bonusDayTimer', 'bonusStartsIn', 'bonusEndsIn', 'timerDuration']

  for (const file of files) {
    const language = file.slice(0, -5)
    const translation = JSON.parse(await readFile(new URL(file, localesDir), 'utf8'))
    const i18n = i18next.createInstance()
    await i18n.init({
      lng: language,
      fallbackLng: 'en',
      resources: { en: { translation: english }, [language]: { translation } },
    })
    for (const key of keys) {
      const fullKey = `synergyShinyWar2026.${key}`
      assert.equal(i18n.exists(fullKey), true, `${language}: missing ${fullKey}`)
    }
  }
})
