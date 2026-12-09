const RENDERER_URL = 'https://apis.fiereu.de/pokemmoclothes/v1'
const SLOT_ORDER = [6, 12, 4, 5, 8, 3, 2, 10, 9, 7]

export function getPreviewUrl(view, outfit, cosmeticsById) {
  const slots = SLOT_ORDER.map(slot => {
    const selection = outfit[slot]
    if (selection.itemId === '0') return '0'

    const cosmetic = cosmeticsById.get(selection.itemId)
    if (!cosmetic || cosmetic.item_id == null) return null

    let value = String(cosmetic.item_id)
    if (selection.dyeId !== null) value += `d${selection.dyeId}`
    if (selection.variationId !== null) value += `s${selection.variationId}`
    return value
  })

  if (slots.includes(null)) return null
  return `${RENDERER_URL}/${view}/2/1/${slots.join('/')}.png`
}
