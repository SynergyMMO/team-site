import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const viewer = new URL('../src/pages/CosmeticViewer/cosmetic-viewer-app/', import.meta.url)
const readJson = async name => JSON.parse(await readFile(new URL(name, viewer), 'utf8'))

// Catches a re-export that changes the items or cell layout the corrections point at.
test('every cosmetic viewer frame fix still matches the catalog', async () => {
  const [catalog, fixes] = await Promise.all([readJson('catalog.json'), readJson('fixes.json')])
  const items = new Map(catalog.items.map(item => [item.key, item]))

  for (const [key, fix] of Object.entries(fixes)) {
    const item = items.get(key)
    assert.ok(item, `${key} is not in the catalog`)
    if (fix.name !== undefined) assert.ok(typeof fix.name === 'string' && fix.name.length > 0, `${key}: invalid name`)
    const cells = [...item.cells, ...(fix.extraSheet?.cells || [])]
    if (fix.extraSheet) {
      const png = await readFile(new URL(fix.extraSheet.sheet, viewer))
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${key}: invalid extra sheet`)
      assert.ok(fix.extraSheet.cells.every(([w, h]) => w > 0 && h > 0 && w <= png.readUInt32BE(16) && h <= png.readUInt32BE(20)), `${key}: invalid extra cell size`)
    }
    for (const [view, steps] of Object.entries(fix)) {
      if (view === 'name' || view === 'stylesAsAnimation' || view === 'extraSheet') continue
      assert.ok(catalog.views.includes(view), `${key}: unknown view ${view}`)
      assert.equal(steps.length, item.styles[0].length, `${key} ${view}: step count`)
      for (const layer of steps.flat()) {
        assert.ok(cells[layer.c ?? layer], `${key} ${view}: missing cell ${layer.c ?? layer}`)
      }
    }
  }
})

test('flaming demon skull styles become four animation frames', async () => {
  const [catalog, fixes, script] = await Promise.all([readJson('catalog.json'), readJson('fixes.json'), readFile(new URL('fixes.js', viewer), 'utf8')])
  const window = {}
  const fetch = async path => ({ json: async () => structuredClone(path.startsWith('catalog.json') ? catalog : fixes) })
  runInNewContext(script, { window, fetch })
  const corrected = await window.loadCatalog()

  for (const [key, name] of [['1_365', 'Orange Flaming Demon Skull'], ['1_367', 'Blue Flaming Demon Skull']]) {
    const original = catalog.items.find(item => item.key === key)
    const item = corrected.items.find(item => item.key === key)
    assert.equal(item.name, name)
    assert.equal(item.anim.ms, 200)
    assert.deepEqual([...item.anim.seq], [0, 1, 2, 3])
    assert.equal(item.styles.length, 1)
    assert.equal(item.styles[0].length, 4)
    assert.deepEqual(JSON.parse(JSON.stringify(item.styles[0])), original.styles.slice(0, 4).map(style => style[0]))
  }
})

test('wing corrections add the rear layer without changing the saved sprites', async () => {
  const [catalog, fixes, script] = await Promise.all([readJson('catalog.json'), readJson('fixes.json'), readFile(new URL('fixes.js', viewer), 'utf8')])
  const window = {}
  const fetch = async path => ({ json: async () => structuredClone(path.startsWith('catalog.json') ? catalog : fixes) })
  runInNewContext(script, { window, fetch })
  const corrected = await window.loadCatalog()

  for (const [key, name] of [['5_68', 'Glistening Blue Wings'], ['5_73', 'Glistening Purple Wings']]) {
    const original = catalog.items.find(item => item.key === key)
    const item = corrected.items.find(item => item.key === key)
    assert.equal(item.name, name)
    assert.equal(item.anim, null)
    assert.equal(item.styles.length, 5)
    assert.deepEqual(item.cells, original.cells)
    assert.deepEqual(item.styles.slice(1), original.styles.slice(1))
    for (const view of catalog.views.filter(view => view !== 'battle')) {
      assert.deepEqual(item.styles[0][0][view], original.styles[0][0][view])
    }
    assert.equal(item.styles[0][0].battle.length, 2)
    assert.equal(item.styles[0][0].battle[0].c, 34)
    assert.equal(item.styles[0][0].battle[0].b, true)
    assert.equal(item.styles[0][0].battle[1].c, 0)
    assert.equal(item.styles[0][0].battle[1].b, false)
  }
})
