import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DEFAULT_CLOTHES, EQUIPMENT_SLOTS } from '../src/pages/CosmeticViewer/outfitDefaults.js'
import { getPreviewUrl } from '../src/pages/CosmeticViewer/previewUrl.js'

const DATA_URL = 'https://raw.githubusercontent.com/PokeMMO-Tools/pokemmo-data/main/data'
const USAGE = 'Usage: node scripts/testCosmeticId.mjs <api:ID|ID> [--renderer-id ID] [--slot NAME|ID]'

function positiveId(value, label) {
  if (!/^[1-9]\d*$/.test(value || '') || !Number.isSafeInteger(Number(value))) {
    throw new Error(`${label} must be a positive integer.`)
  }
  return Number(value)
}

function parseArgs(args) {
  if (args.length === 1 && args[0] === '--help') return null
  const apiId = positiveId(args[0]?.replace(/^api:/, ''), 'API item ID')
  const options = {}
  for (let i = 1; i < args.length; i += 2) {
    const option = args[i]
    if (!['--renderer-id', '--slot'].includes(option) || !args[i + 1] || options[option]) {
      throw new Error(`Invalid or repeated option: ${option}\n${USAGE}`)
    }
    options[option] = args[i + 1]
  }
  return { apiId, options }
}

async function fetchData(path, fetchImpl) {
  const response = await fetchImpl(`${DATA_URL}/${path}`, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`Could not fetch ${path}: HTTP ${response.status}.`)
  const data = await response.json()
  if (!Array.isArray(data)) throw new Error(`Unexpected data format in ${path}.`)
  return data
}

export async function testCosmeticId(args, fetchImpl = fetch, log = console.log) {
  const parsed = parseArgs(args)
  if (!parsed) {
    log(USAGE)
    return
  }

  const { apiId, options } = parsed
  const [items, cosmetics, crosswalk] = await Promise.all([
    fetchData('items.json', fetchImpl),
    fetchData('items-cosmetic.json', fetchImpl),
    readFile(new URL('../src/data/cosmetics/apiItems.json', import.meta.url), 'utf8').then(JSON.parse),
  ])
  const item = items.find(entry => Number(entry.id) === apiId)
  if (!item) throw new Error(`API item ${apiId} was not found in the upstream item list.`)
  log(`Item: ${item.name} (API ID ${apiId}, type ${item.type})`)
  if (Number(item.type) !== 5) throw new Error('This item is not marked as a cosmetic in the upstream item list.')

  const cosmetic = cosmetics.find(entry => (
    (Array.isArray(entry.item_id) ? entry.item_id : [entry.item_id]).some(id => Number(id) === apiId)
  ))
  const slot = options['--slot']
    ? EQUIPMENT_SLOTS.find(entry => (
      entry.label.toLowerCase() === options['--slot'].toLowerCase() ||
      String(entry.id) === options['--slot']
    ))
    : EQUIPMENT_SLOTS.find(entry => entry.id === Number(cosmetic?.slot))
  if (!slot) {
    throw new Error('No supported equipment slot is known for this item. Supply --slot NAME or --slot ID.')
  }

  const mapping = crosswalk.find(entry => Number(entry.apiID) === apiId)
  const rendererId = options['--renderer-id']
    ? positiveId(options['--renderer-id'], 'Renderer ID')
    : mapping ? positiveId(String(mapping.id), 'Mapped renderer ID') : apiId
  const source = options['--renderer-id'] ? 'manually supplied' : mapping ? 'existing crosswalk' : 'unverified API ID guess'
  log(`Slot: ${slot.label}; renderer ID: ${rendererId} (${source}).`)

  const outfit = Object.fromEntries(EQUIPMENT_SLOTS.map(({ id }) => [
    id, { itemId: String(DEFAULT_CLOTHES[id]), dyeId: null, variationId: null },
  ]))
  const rendererItems = new Map(Object.values(DEFAULT_CLOTHES).map(id => [String(id), { item_id: id }]))
  const emptySlotOutfit = { ...outfit, [slot.id]: { itemId: '0', dyeId: null, variationId: null } }
  const candidateOutfit = { ...outfit, [slot.id]: { itemId: String(rendererId), dyeId: null, variationId: null } }
  rendererItems.set(String(rendererId), { item_id: rendererId })
  const baselineUrl = getPreviewUrl(2, emptySlotOutfit, rendererItems)
  const candidateUrl = getPreviewUrl(2, candidateOutfit, rendererItems)
  log(`Baseline: ${baselineUrl}`)
  log(`Candidate: ${candidateUrl}`)

  const response = await fetchImpl(candidateUrl, { signal: AbortSignal.timeout(20000) })
  if (!response.ok || !response.headers.get('content-type')?.toLowerCase().startsWith('image/png')) {
    if (response.body) await response.body.cancel()
    throw new Error(`Renderer did not return a PNG (HTTP ${response.status}). This does not prove the item is absent.`)
  }
  if (response.body) await response.body.cancel()
  log('PNG returned. Open both URLs and compare them visually; a response alone does not confirm the item or mapping.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  testCosmeticId(process.argv.slice(2)).catch(error => {
    console.error(`Cosmetic test failed: ${error.message}`)
    process.exitCode = 1
  })
}
