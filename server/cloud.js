// Cloud storage for Kairo: one JSON document in Upstash Redis, guarded by a revision number.
// Used by the Vercel function (api/data.js), the dev server (kairo-bridge.js) and scripts/kairo-cloud.mjs.
//
// Keys: kairo:rev (number), kairo:data (JSON), kairo:history (list of older copies, roughly hourly).
import crypto from 'node:crypto'

const KEYS = ['kairo:rev', 'kairo:data', 'kairo:history:at', 'kairo:history']
const HISTORY_EVERY = 3600 // seconds
const HISTORY_KEEP = 48

// Saves only if nobody else saved since `baseRev`, and now and then keeps the old copy in history.
const WRITE_SCRIPT = `
local rev = tonumber(redis.call('GET', KEYS[1]) or '0')
if tonumber(ARGV[1]) ~= rev then return {0, rev} end
local last = tonumber(redis.call('GET', KEYS[3]) or '0')
local old = redis.call('GET', KEYS[2])
if old and tonumber(ARGV[3]) - last > ${HISTORY_EVERY} then
  redis.call('LPUSH', KEYS[4], old)
  redis.call('LTRIM', KEYS[4], 0, ${HISTORY_KEEP - 1})
  redis.call('SET', KEYS[3], ARGV[3])
end
redis.call('SET', KEYS[2], ARGV[2])
redis.call('SET', KEYS[1], rev + 1)
return {1, rev + 1}
`

// Vercel's Upstash integration names the variables KV_REST_API_URL/TOKEN, optionally with a custom
// prefix (STORAGE_KV_REST_API_URL, …); Upstash's own integration uses UPSTASH_REDIS_REST_URL/TOKEN.
export function redisConfig(env) {
  const urlKey = Object.keys(env).find((k) => /(^|_)KV_REST_API_URL$/.test(k)) ?? (env.UPSTASH_REDIS_REST_URL ? 'UPSTASH_REDIS_REST_URL' : null)
  if (!urlKey || !env[urlKey]) return null
  const tokenKey = urlKey.replace(/URL$/, 'TOKEN')
  return env[tokenKey] ? { url: env[urlKey].replace(/\/$/, ''), token: env[tokenKey] } : null
}

export function createCloud({ url, token }) {
  async function command(args) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok || body.error) throw new Error(`Redis: ${body.error || res.status}`)
    return body.result
  }

  return {
    async read() {
      const [rev, data] = await command(['MGET', KEYS[0], KEYS[1]])
      return { rev: Number(rev ?? 0), data: data ? JSON.parse(data) : null }
    },
    // Resolves { ok: true, rev } or { ok: false, rev } when someone saved in between.
    async write(baseRev, data) {
      const [ok, rev] = await command(['EVAL', WRITE_SCRIPT, String(KEYS.length), ...KEYS, String(baseRev), JSON.stringify(data), String(Math.floor(Date.now() / 1000))])
      return { ok: ok === 1, rev: Number(rev) }
    },
    async history() {
      const list = await command(['LRANGE', KEYS[3], '0', '-1'])
      return list.map((raw) => JSON.parse(raw))
    },
  }
}

// ---------- HTTP ----------

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  let raw = ''
  for await (const chunk of req) raw += chunk
  return JSON.parse(raw || '{}')
}

function keyMatches(given, expected) {
  const a = Buffer.from(String(given ?? ''))
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// GET  /api/data            → { rev, data }
// PUT  /api/data {baseRev, data} → { rev } or 409 { rev, data } with the newer copy to merge with
// Every request needs the `x-kairo-key` header to match KAIRO_KEY, except on the local dev server.
export async function handle(req, res, env, { local = false } = {}) {
  const config = redisConfig(env)
  if (!config) return send(res, 503, { error: 'not-configured', message: 'No Upstash Redis connected.' })
  if (!local) {
    if (!env.KAIRO_KEY) return send(res, 503, { error: 'not-configured', message: 'KAIRO_KEY is not set.' })
    if (!keyMatches(req.headers['x-kairo-key'], env.KAIRO_KEY)) return send(res, 401, { error: 'key' })
  }
  const cloud = createCloud(config)
  try {
    if (req.method === 'GET') return send(res, 200, await cloud.read())
    if (req.method === 'PUT') {
      const { baseRev, data } = await readBody(req)
      if (typeof baseRev !== 'number' || !data || !Array.isArray(data.tasks)) return send(res, 400, { error: 'bad-request' })
      const result = await cloud.write(baseRev, data)
      if (result.ok) return send(res, 200, { rev: result.rev })
      return send(res, 409, await cloud.read())
    }
    res.setHeader('Allow', 'GET, PUT')
    send(res, 405, { error: 'method' })
  } catch (e) {
    send(res, 502, { error: 'storage', message: e.message })
  }
}
