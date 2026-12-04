import test from 'node:test'
import assert from 'node:assert/strict'
import { get } from 'node:http'
import express from 'express'
import { protectEditor } from './editorSecurity.mjs'

async function withEditor(run) {
  const app = express()
  protectEditor(app)
  let writes = 0
  app.post('/api/write', (req, res) => {
    writes += 1
    res.json({ writes })
  })

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  const origin = `http://127.0.0.1:${server.address().port}`

  try {
    await run({ origin, getWrites: () => writes })
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

test('allows same-origin writes only with the current editor token', async () => {
  await withEditor(async ({ origin, getWrites }) => {
    const tokenResponse = await fetch(`${origin}/api/editor-token`)
    assert.equal(tokenResponse.status, 200)
    assert.equal(tokenResponse.headers.get('cache-control'), 'no-store')
    const { token } = await tokenResponse.json()

    for (const headers of [
      { Origin: origin },
      { Origin: origin, 'X-Editor-Token': 'invalid' },
      { 'X-Editor-Token': token },
      { Origin: 'https://attacker.example', 'X-Editor-Token': token },
    ]) {
      const response = await fetch(`${origin}/api/write`, { method: 'POST', headers })
      assert.equal(response.status, 403, JSON.stringify(headers))
    }
    assert.equal(getWrites(), 0)

    const response = await fetch(`${origin}/api/write`, {
      method: 'POST',
      headers: { Origin: origin, 'X-Editor-Token': token },
    })
    assert.equal(response.status, 200)
    assert.equal(getWrites(), 1)
  })
})

test('rejects hostile hosts and origins before exposing the token', async () => {
  await withEditor(async ({ origin }) => {
    const hostileHostStatus = await new Promise((resolve, reject) => {
      get(`${origin}/api/editor-token`, { headers: { Host: 'attacker.example' } }, (response) => {
        response.resume()
        resolve(response.statusCode)
      }).on('error', reject)
    })
    assert.equal(hostileHostStatus, 403)

    for (const headers of [
      { Origin: 'https://attacker.example' },
      { Origin: 'null' },
    ]) {
      const response = await fetch(`${origin}/api/editor-token`, { headers })
      assert.equal(response.status, 403, JSON.stringify(headers))
    }
  })
})

test('tokens cannot be reused across editor instances', async () => {
  await withEditor(async ({ origin: firstOrigin }) => {
    const { token } = await (await fetch(`${firstOrigin}/api/editor-token`)).json()
    await withEditor(async ({ origin, getWrites }) => {
      const response = await fetch(`${origin}/api/write`, {
        method: 'POST',
        headers: { Origin: origin, 'X-Editor-Token': token },
      })
      assert.equal(response.status, 403)
      assert.equal(getWrites(), 0)
    })
  })
})
