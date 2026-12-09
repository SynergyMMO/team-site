import { useMemo, useState } from 'react'
import { useDocumentHead } from '../../hooks/useDocumentHead'
import apiItems from '../../data/cosmetics/apiItems.json'
import cosmeticsData from '../../data/cosmetics/item-cosmetic.json'
import itemsData from '../../data/cosmetics/item.json'
import { InterfaceItems } from '../../data/cosmetics/interfaceItems'
import { getPreviewUrl } from './previewUrl'
import { DEFAULT_CLOTHES, EQUIPMENT_SLOTS } from './outfitDefaults'
import styles from './CosmeticViewer.module.css'

const VIEWS = ['Battle', 'Back', 'Front', 'Side', 'Female', 'Male']
const DYEABLE_ATTRIBUTES = new Set([8, 24, 9])

function createDefaultOutfit(catalog) {
  return Object.fromEntries(EQUIPMENT_SLOTS.map(({ id }) => {
    const itemId = DEFAULT_CLOTHES[id] || 0
    const cosmetic = catalog.get(String(itemId))
    return [id, {
      itemId: cosmetic ? String(itemId) : '0',
      dyeId: null,
      variationId: null,
    }]
  }))
}

function getItemLabel(item) {
  return item?.en_name || item?.name || 'Unknown cosmetic'
}

function getAttributeLabels(attribute) {
  return Object.entries(InterfaceItems.attribute)
    .filter(([value]) => (Number(attribute) & Number(value)) === Number(value))
    .map(([, label]) => label)
}

function CharacterPreview({ url, view }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className={styles.previewMessage} role="alert">
        <h3>Character preview unavailable</h3>
        <p>The rendering service could not load this outfit. Try another selection or view.</p>
        <button type="button" className={styles.secondaryButton} onClick={() => setFailed(false)}>Retry</button>
      </div>
    )
  }

  return (
    <div className={styles.previewImageContainer}>
      <img
        className={styles.previewImage}
        src={url}
        alt={`${view} view of the selected character outfit`}
        onError={() => setFailed(true)}
      />
    </div>
  )
}

export default function CosmeticViewer() {
  useDocumentHead({
    title: 'Cosmetic Viewer - Team Synergy',
    description: 'Browse PokeMMO cosmetics and configure an outfit.',
    canonicalPath: '/cosmetic-viewer',
    robots: 'index, follow',
  })

  const { itemById, cosmeticById, cosmeticsBySlot, apiIdByItemId } = useMemo(() => {
    const itemMap = new Map(itemsData.map(item => [
      String(item.catalog_key ?? item.id),
      item,
    ]))
    const cosmeticMap = new Map()
    const slotMap = new Map(EQUIPMENT_SLOTS.map(({ id }) => [id, []]))

    cosmeticsData.forEach(cosmetic => {
      const itemIds = Array.isArray(cosmetic.item_id) ? cosmetic.item_id : [cosmetic.item_id]
      itemIds.forEach(rawId => {
        const catalogKey = String(cosmetic.catalog_key ?? rawId)
        if (
          (!Number.isInteger(Number(rawId)) && !catalogKey.startsWith('api:')) ||
          !slotMap.has(Number(cosmetic.slot))
        ) return

        const entry = {
          ...cosmetic,
          item_id: rawId === null ? null : Number(rawId),
          catalog_key: catalogKey,
        }
        cosmeticMap.set(catalogKey, entry)
        slotMap.get(Number(cosmetic.slot)).push(entry)
      })
    })

    slotMap.forEach(cosmetics => cosmetics.sort((a, b) => (
      getItemLabel(itemMap.get(a.catalog_key)).localeCompare(getItemLabel(itemMap.get(b.catalog_key)))
    )))

    const apiMap = new Map(apiItems.map(item => [Number(item.id), Number(item.apiID)]))
    return {
      itemById: itemMap,
      cosmeticById: cosmeticMap,
      cosmeticsBySlot: slotMap,
      apiIdByItemId: apiMap,
    }
  }, [])

  const [outfit, setOutfit] = useState(() => createDefaultOutfit(cosmeticById))

  const equippedCount = Object.values(outfit).filter(item => item.itemId !== '0').length
  const previewUrls = VIEWS.map((view, index) => getPreviewUrl(index, outfit, cosmeticById))
  const unmappedSlots = EQUIPMENT_SLOTS.filter(({ id }) => (
    outfit[id].itemId !== '0' && cosmeticById.get(outfit[id].itemId)?.item_id == null
  ))

  const selectCosmetic = (slotId, itemId) => {
    setOutfit(current => ({
      ...current,
      [slotId]: {
        itemId,
        dyeId: null,
        variationId: null,
      },
    }))
  }

  const setDye = (slotId, dyeId) => {
    setOutfit(current => ({
      ...current,
      [slotId]: { ...current[slotId], dyeId },
    }))
  }

  const setVariation = (slotId, variationId) => {
    setOutfit(current => ({
      ...current,
      [slotId]: { ...current[slotId], variationId },
    }))
  }

  const randomizeOutfit = () => {
    setOutfit(Object.fromEntries(EQUIPMENT_SLOTS.map(({ id }) => {
      const choices = cosmeticsBySlot.get(id) || []
      const renderableChoices = choices.filter(cosmetic => cosmetic.item_id !== null)
      const selected = renderableChoices[Math.floor(Math.random() * renderableChoices.length)]
      return [id, {
        itemId: selected?.catalog_key || '0',
        dyeId: null,
        variationId: null,
      }]
    })))
  }

  const resetOutfit = () => setOutfit(createDefaultOutfit(cosmeticById))

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <h1>Cosmetic Viewer</h1>
          <p className={styles.intro}>
            Browse the cosmetic catalog and build an outfit using the supplied PokeMMO item data.
          </p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={randomizeOutfit}>
            Randomize outfit
          </button>
          <button type="button" className={styles.secondaryButton} onClick={resetOutfit}>
            Reset
          </button>
        </div>
      </header>

      <div className={styles.workspace}>
        <section className={styles.previewCard} aria-labelledby="preview-title">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>CHARACTER PREVIEW</p>
              <h2 id="preview-title">Character views</h2>
            </div>
            <span className={styles.itemCount}>{equippedCount} items equipped</span>
          </div>

          {previewUrls[0] ? (
            <div className={styles.previewGrid}>
              {VIEWS.map((view, index) => (
                <div className={styles.previewView} key={view}>
                  <h3>{view}</h3>
                  <CharacterPreview key={previewUrls[index]} url={previewUrls[index]} view={view} />
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.previewMessage} role="status">
              <h3>Character preview unavailable</h3>
              <p>
                No renderer item ID is known for the selected {unmappedSlots.map(slot => slot.label).join(', ')}.
                Choose another item to see the outfit.
              </p>
            </div>
          )}

          <div className={styles.previewFooter}>
            <span><a href="https://pokemmohub.com/tools/cosmetics/" target="_blank" rel="noreferrer">Preview rendered by FieryEU / PokeMMOHub</a></span>
          </div>
        </section>

        <section className={styles.equipmentCard} aria-labelledby="equipment-title">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>OUTFIT BUILDER</p>
              <h2 id="equipment-title">Equipment</h2>
            </div>
            <span className={styles.totalCount}>{cosmeticById.size} cosmetics</span>
          </div>

          <div className={styles.slotGrid}>
            {EQUIPMENT_SLOTS.map(({ id, label }) => {
              const selected = outfit[id]
              const cosmetic = cosmeticById.get(selected.itemId)
              const item = cosmetic && itemById.get(cosmetic.catalog_key)
              const choices = cosmeticsBySlot.get(id) || []
              const attributes = getAttributeLabels(cosmetic?.attribute || 0)
              const isDyeable = cosmetic && DYEABLE_ATTRIBUTES.has(Number(cosmetic.attribute))
              const hasVariations = Number(cosmetic?.attribute) === 54
              const description = typeof item?.description === 'string'
                ? item.description
                : item?.description?.en || item?.description?.zh
              const releaseMonth = Number(cosmetic?.month)
                ? new Date(2000, Number(cosmetic.month) - 1).toLocaleString('en', { month: 'long' })
                : null
              const assetKey = cosmetic?.item_id == null
                ? cosmetic ? 'No renderer ID mapping' : 'none'
                : `${cosmetic.item_id}${selected.dyeId === null ? '' : `d${selected.dyeId}`}${selected.variationId === null ? '' : `s${selected.variationId}`}`
              const apiId = cosmetic?.api_id ?? apiIdByItemId.get(Number(cosmetic?.item_id))

              return (
                <article className={styles.slotCard} key={id}>
                  <label className={styles.slotLabel} htmlFor={`cosmetic-slot-${id}`}>{label}</label>
                  <select
                    id={`cosmetic-slot-${id}`}
                    className={styles.cosmeticSelect}
                    value={selected.itemId}
                    onChange={event => selectCosmetic(id, event.target.value)}
                  >
                    <option value="0">No {label.toLowerCase()} cosmetic</option>
                    {choices.map(choice => (
                      <option key={choice.catalog_key} value={choice.catalog_key}>
                        {getItemLabel(itemById.get(choice.catalog_key))}
                      </option>
                    ))}
                  </select>

                  {cosmetic && (
                    <div className={styles.cosmeticDetails}>
                      <div className={styles.metaLine}>
                        {cosmetic.item_id !== null && <span>Item ID {cosmetic.item_id}</span>}
                        {apiId !== undefined && (
                          <span>API ID {apiId}</span>
                        )}
                        {cosmetic.item_id === null && <span>Preview unavailable: no renderer ID mapping</span>}
                      </div>

                      {(isDyeable || hasVariations) && (
                        <div className={styles.modifierRow}>
                          {isDyeable && (
                            <details className={styles.dyePicker}>
                              <summary>
                                <span
                                  className={styles.dyeSwatch}
                                  style={{
                                    backgroundColor: selected.dyeId === null
                                      ? '#7b8294'
                                      : `rgb(${InterfaceItems.dyeColors[selected.dyeId].rgb.join(',')})`,
                                  }}
                                />
                                Dye{selected.dyeId === null ? '' : `: ${InterfaceItems.dyeColors[selected.dyeId].name}`}
                              </summary>
                              <div className={styles.dyePalette} aria-label={`${label} dye colors`}>
                                {InterfaceItems.dyeColors.map(color => (
                                  <button
                                    type="button"
                                    key={color.id}
                                    className={styles.dyeColor}
                                    style={{ backgroundColor: `rgb(${color.rgb.join(',')})` }}
                                    aria-label={`${color.name}, dye ${color.id}`}
                                    aria-pressed={selected.dyeId === color.id}
                                    title={`${color.name} (d${color.id})`}
                                    onClick={() => setDye(id, color.id)}
                                  />
                                ))}
                              </div>
                            </details>
                          )}
                          {hasVariations && (
                            <div className={styles.variationControl} role="group" aria-label={`${label} variation`}>
                              <span>Variation</span>
                              {[0, 1].map(variationId => (
                                <button
                                  type="button"
                                  key={variationId}
                                  className={styles.variationButton}
                                  aria-pressed={(selected.variationId ?? 0) === variationId}
                                  onClick={() => setVariation(id, variationId)}
                                >
                                  {variationId + 1}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <details className={styles.itemInfo}>
                        <summary>Item details</summary>
                        <dl>
                          <dt>Festival</dt>
                          <dd>{InterfaceItems.festival[cosmetic.festival] || 'Not specified'}</dd>
                          <dt>Availability</dt>
                          <dd>{InterfaceItems.limitations[cosmetic.limitation] || 'Not specified'}</dd>
                          <dt>Released</dt>
                          <dd>{[releaseMonth, cosmetic.year || null].filter(Boolean).join(' ') || 'Not specified'}</dd>
                          <dt>Attributes</dt>
                          <dd>{attributes.length ? attributes.join(', ') : 'None'}</dd>
                          <dt>Renderer ID</dt>
                          <dd><code>{assetKey}</code></dd>
                          {description && (
                            <>
                              <dt>Description</dt>
                              <dd>{description}</dd>
                            </>
                          )}
                        </dl>
                      </details>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
