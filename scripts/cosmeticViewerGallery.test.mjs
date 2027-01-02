import assert from 'node:assert/strict'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import express from 'express'
import puppeteer from 'puppeteer'

const viewer = fileURLToPath(new URL('../src/pages/CosmeticViewer/cosmetic-viewer-app/', import.meta.url))

test('gallery and viewer animate cosmetics and leave static cosmetics unchanged', async t => {
  const server = express().use(express.static(viewer)).listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())))
  await once(server, 'listening')

  const browser = await puppeteer.launch({ headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`http://127.0.0.1:${server.address().port}/review.html`)
  await page.waitForFunction(() => document.querySelectorAll('#slot option').length > 0)
  await page.select('#slot', '2')

  const animated = '.item[data-key="2_48"]'
  const imageData = selector => page.$$eval(`${selector} canvas`, canvases => canvases.map(canvas => canvas.toDataURL()))
  const wingPixels = async (selector, scale) => page.$eval(selector, (canvas, zoom) => {
    const context = canvas.getContext('2d')
    return [[10, 60], [65, 65]].map(([x, y]) => [...context.getImageData(x * zoom + 1, y * zoom + 1, 1, 1).data])
  }, scale)
  const colors = {
    '5_68': [[39, 52, 126, 255], [128, 172, 255, 255]],
    '5_73': [[69, 48, 102, 255], [198, 168, 232, 255]],
  }
  const showItem = async selector => {
    await page.$eval(selector, element => element.scrollIntoView())
    await page.waitForFunction(selector => {
      const canvases = document.querySelectorAll(`${selector} canvas`)
      return canvases.length === 6 && [...canvases].every(canvas => canvas.width !== 300)
    }, {}, selector)
  }

  for (const filter of ['all', 'anim']) {
    await page.select('#filter', filter)
    await showItem(animated)
    const before = await imageData(animated)
    await page.waitForFunction((selector, previous) =>
      [...document.querySelectorAll(`${selector} canvas`)].some((canvas, i) => canvas.toDataURL() !== previous[i]),
    { timeout: 5000 }, animated, before)
  }

  await page.select('#filter', 'all')
  const staticKey = await page.evaluate(async () => (await loadCatalog()).items.find(item => item.slot === 2 && !item.anim).key)
  const staticItem = `.item[data-key="${staticKey}"]`
  await showItem(staticItem)
  const before = await imageData(staticItem)
  await new Promise(resolve => setTimeout(resolve, 600))
  assert.deepEqual(await imageData(staticItem), before)

  await page.select('#slot', '5')
  for (const [key, name] of [['5_68', 'Glistening Blue Wings'], ['5_73', 'Glistening Purple Wings']]) {
    const selector = `.item[data-key="${key}"]`
    await showItem(selector)
    assert.match(await page.$eval(`${selector} h3`, element => element.textContent), new RegExp(name))
    assert.deepEqual(await wingPixels(`${selector} canvas[data-view="battle"]`, 2), colors[key])
    const firstFrame = await imageData(selector)
    await new Promise(resolve => setTimeout(resolve, 600))
    assert.deepEqual(await imageData(selector), firstFrame)
  }
  await page.select('#filter', 'anim')
  for (const key of ['5_68', '5_73']) {
    assert.equal(await page.$(`.item[data-key="${key}"]`), null)
  }

  await page.select('#slot', '1')
  for (const [key, name] of [['1_365', 'Orange Flaming Demon Skull'], ['1_367', 'Blue Flaming Demon Skull']]) {
    const selector = `.item[data-key="${key}"]`
    await showItem(selector)
    assert.match(await page.$eval(`${selector} h3`, element => element.textContent), new RegExp(name))
    const before = await imageData(selector)
    await page.waitForFunction((itemSelector, previous) =>
      [...document.querySelectorAll(`${itemSelector} canvas`)].some((canvas, i) => canvas.toDataURL() !== previous[i]),
    { timeout: 5000 }, selector, before)
  }

  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
  await page.waitForFunction(() => [...document.querySelectorAll('#slots .card')].some(card =>
    card.querySelector('h3')?.textContent === 'Back' && card.querySelector('select.item').options.length > 1))
  for (const [key, name] of [['5_68', 'Glistening Blue Wings'], ['5_73', 'Glistening Purple Wings']]) {
    const info = await page.evaluate(itemKey => {
      const card = [...document.querySelectorAll('#slots .card')].find(element => element.querySelector('h3').textContent === 'Back')
      const select = card.querySelector('select.item')
      select.value = itemKey
      select.dispatchEvent(new Event('change'))
      return { name: select.selectedOptions[0].textContent, styleControl: !!card.querySelector('.style') }
    }, key)
    assert.equal(info.name, name)
    assert.equal(info.styleControl, false)
    await page.waitForFunction(itemKey => performance.getEntriesByType('resource').some(entry => entry.name.includes(`/sheets/${itemKey}.png`)), {}, key)
    await new Promise(resolve => setTimeout(resolve, 300))
    assert.deepEqual(await wingPixels('#views .view:first-child canvas', 3), colors[key])
    const firstFrame = await page.$$eval('#views canvas', canvases => canvases.map(canvas => canvas.toDataURL()))
    await new Promise(resolve => setTimeout(resolve, 600))
    assert.deepEqual(await page.$$eval('#views canvas', canvases => canvases.map(canvas => canvas.toDataURL())), firstFrame)
  }

  for (const [key, name] of [['1_365', 'Orange Flaming Demon Skull'], ['1_367', 'Blue Flaming Demon Skull']]) {
    const info = await page.evaluate(itemKey => {
      const card = [...document.querySelectorAll('#slots .card')].find(element => element.querySelector('h3').textContent === 'Hat')
      const select = card.querySelector('select.item')
      select.value = itemKey
      select.dispatchEvent(new Event('change'))
      return select.selectedOptions[0].textContent
    }, key)
    assert.match(info, new RegExp(name))
    await page.waitForFunction(itemKey => performance.getEntriesByType('resource').some(entry =>
      entry.name.includes(`/sheets/${itemKey}.png`)), {}, key)
    const firstFrame = await page.$$eval('#views canvas', canvases => canvases.map(canvas => canvas.toDataURL()))
    await page.waitForFunction(previous =>
      [...document.querySelectorAll('#views canvas')].some((canvas, i) => canvas.toDataURL() !== previous[i]),
    { timeout: 5000 }, firstFrame)
  }

  const randomizedKey = await page.evaluate(async () => {
    const cat = await loadCatalog()
    const pool = cat.items.filter(item => item.slot === 5 && item.game_ids.length && !item.npc_only && !item.unreleased)
      .sort((a, b) => a.name.localeCompare(b.name))
    const index = pool.findIndex(item => item.key === '5_90')
    window.requestAnimationFrame = () => 0
    Math.random = () => (index + 0.5) / pool.length
    document.getElementById('randomize').click()
    const card = [...document.querySelectorAll('#slots .card')].find(element => element.querySelector('h3').textContent === 'Back')
    return card.querySelector('select.item').value
  })
  assert.equal(randomizedKey, '5_90')
  await new Promise(resolve => setTimeout(resolve, 1000))
  const randomized = await page.$$eval('#views canvas', canvases => canvases.map(canvas => canvas.toDataURL()))
  await page.evaluate(() => {
    const card = [...document.querySelectorAll('#slots .card')].find(element => element.querySelector('h3').textContent === 'Back')
    card.querySelector('select.item').dispatchEvent(new Event('change'))
  })
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.deepEqual(await page.$$eval('#views canvas', canvases => canvases.map(canvas => canvas.toDataURL())), randomized)
  assert.equal(await page.$$('#slots .style').then(elements => elements.length), 0)
  assert.deepEqual(errors, [])
})
