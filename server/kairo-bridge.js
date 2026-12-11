// Dev-server bridge between the running app and files on disk, so Claude (or you) can feed it work.
//
//   inbox/*.json          → picked up by the open app and added to the workspace,
//                           then moved to inbox/applied/
//   data/kairo.json       ← a mirror of the app's data, written on every change, so tools can see
//                           which agencies and projects exist
//   /api/data             ↔ the same cloud storage as the live site, when .env.local has the
//                           Upstash credentials (no key needed on localhost)
//
// Only runs with `npm run dev` / `npm run preview`. A deployed build has no bridge and the app
// simply works from browser storage.
import fs from 'node:fs'
import path from 'node:path'
import { loadEnv } from 'vite'
import { handle } from './cloud.js'

export function kairoBridge({ root = process.cwd() } = {}) {
  const inboxDir = path.join(root, 'inbox')
  const appliedDir = path.join(inboxDir, 'applied')
  const dataFile = path.join(root, 'data', 'kairo.json')

  function pending() {
    if (!fs.existsSync(inboxDir)) return []
    return fs
      .readdirSync(inboxDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((file) => {
        try {
          return { file, data: JSON.parse(fs.readFileSync(path.join(inboxDir, file), 'utf8')) }
        } catch (e) {
          return { file, error: e.message }
        }
      })
  }

  function send(res, status, body) {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(body))
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let raw = ''
      req.on('data', (chunk) => (raw += chunk))
      req.on('end', () => {
        try {
          resolve(JSON.parse(raw || '{}'))
        } catch (e) {
          reject(e)
        }
      })
    })
  }

  const env = loadEnv('development', root, '')

  async function middleware(req, res, next) {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/api/data') return handle(req, res, env, { local: true })
    if (!url.pathname.startsWith('/api/kairo/')) return next()
    try {
      if (req.method === 'GET' && url.pathname === '/api/kairo/inbox') return send(res, 200, { files: pending() })

      if (req.method === 'POST' && url.pathname === '/api/kairo/inbox/ack') {
        const { file, result } = await readBody(req)
        if (typeof file !== 'string' || path.basename(file) !== file || !file.endsWith('.json')) return send(res, 400, { error: 'bad file' })
        const from = path.join(inboxDir, file)
        if (fs.existsSync(from)) {
          fs.mkdirSync(appliedDir, { recursive: true })
          const stamp = new Date().toISOString().replace(/[:.]/g, '-')
          fs.renameSync(from, path.join(appliedDir, `${stamp}_${file}`))
          if (result) fs.writeFileSync(path.join(appliedDir, `${stamp}_${file.replace(/\.json$/, '')}.result.json`), JSON.stringify(result, null, 2))
        }
        return send(res, 200, { ok: true })
      }

      if (req.method === 'PUT' && url.pathname === '/api/kairo/snapshot') {
        const data = await readBody(req)
        fs.mkdirSync(path.dirname(dataFile), { recursive: true })
        fs.writeFileSync(dataFile, JSON.stringify({ savedAt: new Date().toISOString(), ...data }, null, 2))
        return send(res, 200, { ok: true })
      }

      send(res, 404, { error: 'not found' })
    } catch (e) {
      send(res, 500, { error: e.message })
    }
  }

  return {
    name: 'kairo-bridge',
    configureServer(server) {
      fs.mkdirSync(inboxDir, { recursive: true })
      server.middlewares.use(middleware)
      // Tell the open app the moment a file lands in the inbox.
      server.watcher.add(inboxDir)
      const notify = (file) => {
        if (path.dirname(file) === inboxDir && file.endsWith('.json')) server.ws.send({ type: 'custom', event: 'kairo:inbox' })
      }
      server.watcher.on('add', notify)
      server.watcher.on('change', notify)
    },
    configurePreviewServer(server) {
      fs.mkdirSync(inboxDir, { recursive: true })
      server.middlewares.use(middleware)
    },
  }
}
