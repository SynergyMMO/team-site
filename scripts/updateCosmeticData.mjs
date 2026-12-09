import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const upstream = 'https://raw.githubusercontent.com/PokeMMO-Tools/pokemmo-data/main'
const outputDirectory = fileURLToPath(new URL('../src/data/cosmetics/', import.meta.url))
const sourcePaths = [
  'data/items-cosmetic.json',
  'data/items.json',
  'locales/zh-CN/item_names.json',
  'locales/zh-CN/item_descriptions.json',
]

async function fetchJson(path) {
  const response = await fetch(`${upstream}/${path}`)
  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}: ${response.status} ${response.statusText}`)
  }
  return response.json()
}

const downloaded = await Promise.all(sourcePaths.map(fetchJson))
const [cosmetics, sourceItems, translatedNames, translatedDescriptions] = downloaded

if (!Array.isArray(cosmetics) || !cosmetics.every(item => (
  item && Number.isInteger(Number(item.slot)) &&
  (Array.isArray(item.item_id) || Number.isInteger(Number(item.item_id))) &&
  (Array.isArray(item.item_id)
    ? item.item_id.every(id => Number.isInteger(Number(id)))
    : Number.isInteger(Number(item.item_id)))
))) {
  throw new Error('Upstream cosmetic data has an unexpected shape; no files were updated.')
}

if (!Array.isArray(sourceItems) || !sourceItems.every(item => (
  item && Number.isInteger(Number(item.id)) && typeof item.name === 'string'
))) {
  throw new Error('Upstream item data has an unexpected shape; no files were updated.')
}

if (!translatedNames || Array.isArray(translatedNames) || !translatedDescriptions || Array.isArray(translatedDescriptions)) {
  throw new Error('Upstream Chinese item translations have an unexpected shape; no files were updated.')
}

const [referenceCosmetics, referenceItems, apiItems] = await Promise.all([
  readFile(new URL('../src/data/cosmetics/legacy-item-cosmetic.json', import.meta.url), 'utf8').then(JSON.parse),
  readFile(new URL('../src/data/cosmetics/legacy-item.json', import.meta.url), 'utf8').then(JSON.parse),
  readFile(new URL('../src/data/cosmetics/apiItems.json', import.meta.url), 'utf8').then(JSON.parse),
])

if (!Array.isArray(referenceCosmetics) || !Array.isArray(referenceItems) || !Array.isArray(apiItems)) {
  throw new Error('The supplied reference cosmetic database is invalid; no files were updated.')
}

const localIdByApiId = new Map(
  apiItems.map(({ id, apiID }) => [Number(apiID), Number(id)])
)
const cosmeticsByLocalId = new Map(
  referenceCosmetics.map(cosmetic => [
    String(cosmetic.item_id),
    { ...cosmetic, catalog_key: String(cosmetic.item_id) },
  ])
)
const sourceItemByApiId = new Map(sourceItems.map(item => [Number(item.id), item]))
let mappedCosmeticIds = 0
let unmappedCosmeticIds = 0

for (const cosmetic of cosmetics) {
  const apiIds = Array.isArray(cosmetic.item_id) ? cosmetic.item_id : [cosmetic.item_id]
  for (const rawApiId of apiIds) {
    const apiId = Number(rawApiId)
    const localId = localIdByApiId.get(apiId)
    if (!localId) {
      const catalogKey = `api:${apiId}`
      cosmeticsByLocalId.set(catalogKey, {
        ...cosmetic,
        item_id: null,
        api_id: apiId,
        catalog_key: catalogKey,
      })
      unmappedCosmeticIds += 1
      continue
    }

    const catalogKey = String(localId)
    const previous = cosmeticsByLocalId.get(catalogKey)
    cosmeticsByLocalId.set(catalogKey, {
      ...previous,
      ...cosmetic,
      item_id: localId,
      api_id: apiId,
      catalog_key: catalogKey,
    })
    mappedCosmeticIds += 1
  }
}

const itemsByLocalId = new Map(referenceItems
  .filter(item => cosmeticsByLocalId.has(String(item.id)))
  .map(item => [Number(item.id), {
    id: Number(item.id),
    catalog_key: String(item.id),
    key: item.key,
    category: item.category,
    en_name: item.en_name,
    name: item.name,
    description: item.description,
  }]))
for (const [apiId, localId] of localIdByApiId) {
  if (!cosmeticsByLocalId.has(String(localId))) continue
  const item = sourceItemByApiId.get(apiId)
  if (!item) continue

  const translationKey = item.name.toLowerCase()
  const catalogKey = String(localId)
  const previous = itemsByLocalId.get(localId) || { id: localId, catalog_key: catalogKey }
  itemsByLocalId.set(localId, {
    ...previous,
    api_id: apiId,
    en_name: item.name,
    name: translatedNames[translationKey] || item.name,
    en_description: item.description,
    description: translatedDescriptions[translationKey] || item.description,
  })
}

for (const cosmetic of cosmeticsByLocalId.values()) {
  if (cosmetic.item_id !== null) continue
  const item = sourceItemByApiId.get(Number(cosmetic.api_id))
  if (!item) {
    throw new Error(`Missing item information for API item ${cosmetic.api_id}; no files were updated.`)
  }

  const translationKey = item.name.toLowerCase()
  itemsByLocalId.set(cosmetic.catalog_key, {
    id: null,
    catalog_key: cosmetic.catalog_key,
    api_id: Number(cosmetic.api_id),
    en_name: item.name,
    name: translatedNames[translationKey] || item.name,
    en_description: item.description,
    description: translatedDescriptions[translationKey] || item.description,
  })
}

await mkdir(outputDirectory, { recursive: true })
const outputFiles = [
  ['item-cosmetic.json', [...cosmeticsByLocalId.values()]],
  ['item.json', [...itemsByLocalId.values()]],
]
const temporaryFiles = []

for (const [fileName, contents] of outputFiles) {
  const outputPath = new URL(`../src/data/cosmetics/${fileName}`, import.meta.url)
  const temporaryPath = new URL(`../src/data/cosmetics/.${fileName}.${process.pid}.tmp`, import.meta.url)
  await writeFile(temporaryPath, `${JSON.stringify(contents, null, 2)}\n`, 'utf8')
  temporaryFiles.push([temporaryPath, outputPath])
}

for (const [temporaryPath, outputPath] of temporaryFiles) {
  await rename(temporaryPath, outputPath)
}

console.log(`Updated local cosmetics (${cosmeticsByLocalId.size} records) and item information (${itemsByLocalId.size} records).`)
console.log(`${mappedCosmeticIds} upstream IDs were mapped to local item IDs; ${unmappedCosmeticIds} are browseable by API ID but have no local asset mapping.`)
console.log('The supplied apiItems.json crosswalk is retained; the data repository does not publish an API-ID crosswalk.')
