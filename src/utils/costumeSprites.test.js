import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getBattleCostumePath, getFollowerCostumePath, getCostumeIconPath, hasCostumeGenders } from './costumeSprites.js'

const costumes = JSON.parse(readFileSync(new URL('../data/costumes.json', import.meta.url), 'utf8'))

test('all costume variants resolve to existing assets', () => {
  for (const costume of costumes) {
    for (const shiny of [false, true]) {
      for (const gender of hasCostumeGenders(costume) ? ['f', 'm'] : ['f']) {
        const options = { shiny, gender }
        const paths = [
          getBattleCostumePath(costume, options),
          getBattleCostumePath(costume, { ...options, back: true }),
          getFollowerCostumePath(costume, options),
          getCostumeIconPath(costume, options),
        ]
        for (const path of paths) {
          assert.ok(existsSync(join(process.cwd(), 'public', path)), `Missing ${path}`)
        }
      }
    }
  }
})

test('new costumes are available to the viewer and shiny showcase', () => {
  for (const name of ['Munchlax', 'Snorlax', 'Dratini', 'Dragonair', 'Dragonite', 'Snover', 'Abomasnow']) {
    const costume = costumes.find(item => item.name === name)
    assert.ok(costume, `Missing ${name}`)
    assert.ok(existsSync(join(process.cwd(), 'public', getBattleCostumePath(costume, { shiny: true, gender: 'm' }))))
  }
})

test('gender-specific battle and shared follower variants use their respective files', () => {
  const gabite = costumes.find(item => item.name === 'Gabite')
  const snover = costumes.find(item => item.name === 'Snover')
  assert.match(getBattleCostumePath(gabite, { gender: 'm' }), /444-f-n-m-1\.webp$/)
  assert.match(getFollowerCostumePath(gabite, { gender: 'm', shiny: true }), /444-s-m-1\.png$/)
  assert.match(getBattleCostumePath(snover, { gender: 'm' }), /459-f-n-m-1\.webp$/)
  assert.match(getFollowerCostumePath(snover, { gender: 'm' }), /459-n-b-1\.png$/)
})
