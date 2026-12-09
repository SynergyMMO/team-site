import test from 'node:test'
import assert from 'node:assert/strict'
import { testCosmeticId } from './testCosmeticId.mjs'

function fakeFetch(items, cosmetics, rendererStatus = 200) {
  const calls = []
  const fetchImpl = async url => {
    calls.push(url)
    if (url.endsWith('/items.json')) return Response.json(items)
    if (url.endsWith('/items-cosmetic.json')) return Response.json(cosmetics)
    return new Response(null, {
      status: rendererStatus,
      headers: { 'content-type': rendererStatus === 200 ? 'image/png' : 'text/plain' },
    })
  }
  return { fetchImpl, calls }
}

test('looks up an unmapped cosmetic and prints candidate and baseline URLs', async () => {
  const { fetchImpl, calls } = fakeFetch(
    [{ id: 4675, name: 'Explosive Hat', type: 5 }],
    [{ item_id: [4675], slot: 2 }],
  )
  const output = []
  await testCosmeticId(['api:4675'], fetchImpl, line => output.push(line))
  assert.match(output.join('\n'), /Explosive Hat.*API ID 4675/)
  assert.match(output.join('\n'), /unverified API ID guess/)
  assert.match(output.join('\n'), /Baseline: .*\/1183\/0\/1316\/1327\/1323\.png/)
  assert.match(output.join('\n'), /Candidate: .*\/1183\/4675\/1316\/1327\/1323\.png/)
  assert.equal(calls.length, 3)
})

test('allows an explicit slot and renderer ID and reports renderer errors', async () => {
  const { fetchImpl } = fakeFetch([{ id: 4675, name: 'Explosive Hat', type: 5 }], [], 500)
  const output = []
  await assert.rejects(
    testCosmeticId(['4675', '--slot', 'hat', '--renderer-id', '1234'], fetchImpl, line => output.push(line)),
    /HTTP 500.*does not prove the item is absent/,
  )
  assert.match(output.join('\n'), /Candidate: .*\/1183\/1234\/1316\/1327\/1323\.png/)
})

test('does not request a preview for an absent item or unknown slot', async () => {
  const absent = fakeFetch([], [])
  await assert.rejects(testCosmeticId(['4675'], absent.fetchImpl), /not found/)
  assert.equal(absent.calls.length, 2)

  const unknownSlot = fakeFetch([{ id: 4675, name: 'Explosive Hat', type: 5 }], [])
  await assert.rejects(testCosmeticId(['4675'], unknownSlot.fetchImpl, () => {}), /Supply --slot/)
  assert.equal(unknownSlot.calls.length, 2)
})
