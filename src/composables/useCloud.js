// Keeps this browser's workspace in sync with the cloud copy behind /api/data (server/cloud.js).
//
// The browser copy stays the working copy, so Kairo keeps working offline or without a cloud.
// Each save names the revision it was based on; if another device saved in between, the two
// copies are merged (lib/sync.js) and saved again.
import { ref, watch } from 'vue'
import { read, write } from '../lib/storage.js'
import { fingerprint, mergeData } from '../lib/sync.js'
import { normalizeData } from '../lib/workspace.js'
import { useWorkspace } from './useWorkspace.js'

const META_KEY = 'kairo-cloud-meta'
const KEY_KEY = 'kairo-cloud-key'

// 'checking' | 'off' | 'needs-key' | 'syncing' | 'synced' | 'offline' | 'error'
const status = ref('checking')
const message = ref('')
const lastSynced = ref(null)
const key = ref(read(KEY_KEY, ''))

// What we last agreed with the cloud: its revision and a hash of the data at that point.
let meta = read(META_KEY, { rev: null, hash: null })
const saveMeta = (next) => write(META_KEY, (meta = next))

// cyrb53: a fast 53-bit string hash, plenty to tell "changed since last sync" apart.
function hash(text) {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

async function request(method, body) {
  let res
  try {
    res = await fetch('/api/data', {
      method,
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'x-kairo-key': key.value },
      body: body && JSON.stringify(body),
    })
  } catch {
    return { kind: 'offline' }
  }
  // A server without the API answers with the app's HTML (or a 404).
  if (!(res.headers.get('content-type') || '').includes('application/json')) return { kind: 'off' }
  const json = await res.json().catch(() => ({}))
  if (res.status === 503) return { kind: 'off', message: json.message }
  if (res.status === 401) return { kind: 'needs-key' }
  if (res.status === 409) return { kind: 'conflict', json }
  if (!res.ok) return { kind: 'error', message: json.message || `Error ${res.status}` }
  return { kind: 'ok', json }
}

function stop(result) {
  status.value = result.kind
  message.value = result.message || ''
  return false
}

let busy = false
let again = false

async function sync() {
  if (busy) return void (again = true)
  if (status.value === 'off') return
  busy = true
  const ws = useWorkspace()
  try {
    if (status.value !== 'synced') status.value = 'syncing'
    let remote = await request('GET')
    for (let attempt = 0; attempt < 4; attempt++) {
      if (remote.kind !== 'ok' && remote.kind !== 'conflict') return stop(remote)
      const { rev, data } = remote.json
      const local = ws.data.value
      const dirty = hash(fingerprint(local)) !== meta.hash

      let upload
      if (ws.overwriteCloud.value || !data) upload = true
      else if (rev === meta.rev) upload = dirty
      else if (!dirty && meta.rev !== null) {
        // Only the cloud changed: take its copy as it is.
        ws.setFromCloud(data)
        upload = false
      } else {
        // Both changed, or this browser has never synced: merge.
        const theirs = normalizeData(data)
        const merged = mergeData(local, theirs)
        ws.setFromCloud(merged)
        upload = fingerprint(merged) !== fingerprint(theirs)
      }

      if (!upload) {
        saveMeta({ rev, hash: hash(fingerprint(ws.data.value)) })
        break
      }

      const sent = fingerprint(ws.data.value)
      const overwrite = ws.overwriteCloud.value
      const put = await request('PUT', { baseRev: rev, data: ws.data.value })
      if (put.kind === 'ok') {
        // Hash what was sent, not what is there now: edits made meanwhile still count as unsynced.
        saveMeta({ rev: put.json.rev, hash: hash(sent) })
        if (overwrite) ws.overwriteCloud.value = false
        break
      }
      if (put.kind !== 'conflict') return stop(put)
      remote = put // someone saved first: merge with their copy and try again
    }
    status.value = 'synced'
    message.value = ''
    lastSynced.value = Date.now()
  } finally {
    busy = false
    if (again) {
      again = false
      sync()
    }
  }
}

let timer
function soon(delay = 800) {
  clearTimeout(timer)
  timer = setTimeout(sync, delay)
}

export function startCloud() {
  const ws = useWorkspace()
  watch(
    ws.data,
    (value) => {
      if (status.value !== 'off' && hash(fingerprint(value)) !== meta.hash) soon()
    },
    { deep: true },
  )
  sync()
  setInterval(() => document.visibilityState === 'visible' && sync(), 20000)
  window.addEventListener('focus', () => sync())
  window.addEventListener('online', () => sync())
}

function setKey(value) {
  key.value = value.trim()
  write(KEY_KEY, key.value)
  status.value = 'syncing'
  sync()
}

export function useCloud() {
  return { status, message, lastSynced, setKey, sync }
}
