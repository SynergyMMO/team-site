import { randomBytes } from 'node:crypto'

export function protectEditor(app) {
  const token = randomBytes(32).toString('hex')

  app.use((req, res, next) => {
    const host = `127.0.0.1:${req.socket.localPort}`
    const origin = `http://${host}`

    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin)) {
      return res.status(403).json({ error: 'Invalid editor host or origin' })
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (req.headers.origin !== origin || req.get('X-Editor-Token') !== token) {
        return res.status(403).json({ error: 'Unauthorized editor request' })
      }
    }

    next()
  })

  app.get('/api/editor-token', (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json({ token })
  })
}
