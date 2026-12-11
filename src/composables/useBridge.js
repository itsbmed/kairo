// Client side of the dev bridge (server/kairo-bridge.js): applies files from inbox/ and mirrors the
// data to data/kairo.json. Without a bridge (a deployed build) every call fails quietly.
import { ref, watch } from 'vue'
import { validateImport } from '../lib/workspace.js'
import { useToast } from './useToast.js'
import { useWorkspace } from './useWorkspace.js'

const connected = ref(false)
const lastImport = ref(null)
let busy = false

const isJson = (res) => res.ok && (res.headers.get('content-type') || '').includes('application/json')

async function checkInbox() {
  if (busy) return
  busy = true
  const { importFile } = useWorkspace()
  const { show } = useToast()
  try {
    const res = await fetch('/api/kairo/inbox', { cache: 'no-store' })
    if (!isJson(res)) return
    connected.value = true
    const { files } = await res.json()
    for (const { file, data, error } of files) {
      const problem = error ? `Not valid JSON: ${error}` : validateImport(data)
      if (problem) {
        show(`Couldn’t import ${file}. ${problem}`)
        continue // left in the inbox so it can be fixed
      }
      const { result, undo } = importFile(file, data)
      await fetch('/api/kairo/inbox/ack', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file, result }) })
      if (result.alreadyApplied) continue
      lastImport.value = { file, at: Date.now(), ...result }
      show(importMessage(result), undo)
    }
  } catch {
    // no bridge
  } finally {
    busy = false
  }
}

function importMessage(r) {
  const parts = []
  if (r.tasks) parts.push(`${r.tasks} task${r.tasks === 1 ? '' : 's'}`)
  if (r.notes) parts.push(`${r.notes} note${r.notes === 1 ? '' : 's'}`)
  const what = parts.join(' and ') || 'Nothing new'
  const where = r.places.length === 1 ? ` to ${r.places[0]}` : r.places.length ? ` to ${r.places.length} places` : ''
  return `Imported ${what}${where}${r.skipped ? ` · ${r.skipped} already there` : ''}`
}

let mirrorTimer
function startMirror() {
  const { data } = useWorkspace()
  watch(
    data,
    (value) => {
      if (!connected.value) return
      clearTimeout(mirrorTimer)
      mirrorTimer = setTimeout(() => {
        fetch('/api/kairo/snapshot', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }).catch(() => {})
      }, 600)
    },
    { deep: true },
  )
}

export function startBridge() {
  startMirror()
  checkInbox().then(() => {
    // Write a first mirror so data/kairo.json exists as soon as the app is open.
    if (connected.value) {
      const { data } = useWorkspace()
      fetch('/api/kairo/snapshot', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data.value) }).catch(() => {})
    }
  })
  window.addEventListener('focus', checkInbox)
  if (import.meta.hot) import.meta.hot.on('kairo:inbox', checkInbox)
}

export function useBridge() {
  return { connected, lastImport, checkInbox }
}
