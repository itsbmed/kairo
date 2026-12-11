// Talks to Kairo's cloud storage directly, with the Upstash credentials from .env.local.
//
//   node scripts/kairo-cloud.mjs pull              write the cloud copy to data/kairo.json
//   node scripts/kairo-cloud.mjs import [files…]   apply inbox files to the cloud (default: all of inbox/*.json)
//
// Open Kairo tabs pick up the change on their next sync (within 20 seconds, or on focus).
import fs from 'node:fs'
import path from 'node:path'
import { createCloud, redisConfig } from '../server/cloud.js'
import { applyImport, normalizeData, validateImport } from '../src/lib/workspace.js'

const root = path.resolve(import.meta.dirname, '..')
for (const file of ['.env', '.env.local']) if (fs.existsSync(path.join(root, file))) process.loadEnvFile(path.join(root, file))

const config = redisConfig(process.env)
if (!config) {
  console.error('No Upstash credentials. Copy them from Vercel → Storage → your database → .env.local into kairo/.env.local.')
  process.exit(1)
}
const cloud = createCloud(config)

async function pull() {
  const { rev, data } = await cloud.read()
  const out = path.join(root, 'data', 'kairo.json')
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify({ savedAt: new Date().toISOString(), rev, ...normalizeData(data ?? {}) }, null, 2))
  const d = normalizeData(data ?? {})
  console.log(`rev ${rev}: ${d.projects.length} projects, ${d.tasks.length} tasks, ${d.notes.length} notes → data/kairo.json`)
}

async function importFile(file) {
  const name = path.basename(file)
  let content
  try {
    content = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (e) {
    return console.error(`✗ ${name}: not valid JSON (${e.message})`)
  }
  const problem = validateImport(content)
  if (problem) return console.error(`✗ ${name}: ${problem}`)

  for (let attempt = 0; attempt < 5; attempt++) {
    const { rev, data } = await cloud.read()
    const { data: next, result } = applyImport(normalizeData(data ?? {}), name, content)
    if (!result.alreadyApplied) {
      const saved = await cloud.write(rev, next)
      if (!saved.ok) continue // a device saved in between; read again and retry
    }
    const applied = path.join(root, 'inbox', 'applied')
    fs.mkdirSync(applied, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    if (path.dirname(path.resolve(file)) === path.join(root, 'inbox')) fs.renameSync(file, path.join(applied, `${stamp}_${name}`))
    fs.writeFileSync(path.join(applied, `${stamp}_${name.replace(/\.json$/, '')}.result.json`), JSON.stringify(result, null, 2))
    if (result.alreadyApplied) return console.log(`= ${name}: already imported earlier`)
    return console.log(`✓ ${name}: ${result.tasks} tasks, ${result.notes} notes to ${result.places.join(', ')}${result.skipped ? ` (${result.skipped} already there)` : ''}${result.projects.length ? ` · new: ${result.projects.join(', ')}` : ''}`)
  }
  console.error(`✗ ${name}: the cloud kept changing, try again`)
}

const [command, ...args] = process.argv.slice(2)
if (command === 'pull') await pull()
else if (command === 'import') {
  const files = args.length ? args : fs.readdirSync(path.join(root, 'inbox')).filter((f) => f.endsWith('.json')).map((f) => path.join(root, 'inbox', f))
  if (!files.length) console.log('Nothing in inbox/.')
  for (const file of files) await importFile(file)
  await pull()
} else {
  console.log('Usage: node scripts/kairo-cloud.mjs pull | import [files…]')
}
