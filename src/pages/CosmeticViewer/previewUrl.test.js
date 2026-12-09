import test from 'node:test'
import assert from 'node:assert/strict'
import { getPreviewUrl } from './previewUrl.js'

const slot = (itemId, dyeId = null, variationId = null) => ({ itemId, dyeId, variationId })
const outfit = {
  6: slot('0'),
  12: slot('0'),
  4: slot('1441'),
  5: slot('1322'),
  8: slot('0'),
  3: slot('1183'),
  2: slot('0'),
  10: slot('1316'),
  9: slot('1327'),
  7: slot('1323'),
}
const cosmetics = new Map(
  ['1441', '1322', '1183', '1316', '1327', '1323', '1002', '1562']
    .map(id => [id, { item_id: Number(id) }])
)

test('builds the reference renderer URL in the expected slot order', () => {
  assert.equal(
    getPreviewUrl(2, outfit, cosmetics),
    'https://apis.fiereu.de/pokemmoclothes/v1/2/2/1/0/0/1441/1322/0/1183/0/1316/1327/1323.png'
  )
})

test('includes dye and variation suffixes without changing other slots', () => {
  const modified = { ...outfit, 7: slot('1002', 7), 2: slot('1562', null, 1) }
  assert.equal(
    getPreviewUrl(0, modified, cosmetics),
    'https://apis.fiereu.de/pokemmoclothes/v1/0/2/1/0/0/1441/1322/0/1183/1562s1/1316/1327/1002d7.png'
  )
})

test('does not send an unmapped API item ID to the renderer', () => {
  const unmapped = { ...outfit, 2: slot('api:2320') }
  assert.equal(getPreviewUrl(2, unmapped, new Map([...cosmetics, ['api:2320', { item_id: null }]])), null)
  assert.equal(getPreviewUrl(2, unmapped, cosmetics), null)
})
