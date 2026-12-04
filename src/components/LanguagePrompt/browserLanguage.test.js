import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getSupportedBrowserLanguage } from './browserLanguage.js'

const supported = ['en', 'de', 'es', 'fr', 'ja', 'pt', 'zh-Hans', 'hi', 'it', 'ko', 'ar']

test('matches supported browser languages and regional variants', () => {
  assert.equal(getSupportedBrowserLanguage('pt-BR', supported), 'pt')
  assert.equal(getSupportedBrowserLanguage('AR-SA', supported), 'ar')
  assert.equal(getSupportedBrowserLanguage('en-US', supported), 'en')
  assert.equal(getSupportedBrowserLanguage('zh-CN', supported), 'zh-Hans')
  assert.equal(getSupportedBrowserLanguage('zh-Hans-SG', supported), 'zh-Hans')
})

test('does not suggest an unsupported or traditional Chinese language', () => {
  for (const language of [undefined, 'nl-NL', 'zh-Hant', 'zh-TW', 'zh-HK']) {
    assert.equal(getSupportedBrowserLanguage(language, supported), null)
  }
})
