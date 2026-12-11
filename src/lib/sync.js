// Merging two copies of the workspace, e.g. this browser's and the cloud's after both changed.
// Each task, note, project and agency is matched by id and the most recently changed copy wins.
// Deletions are kept as tombstones in `removed` (id → time), so a deleted item only comes back
// if it was edited after it was deleted. Plain JS, covered by `npm test`.
import { normalizeData } from './workspace.js'

const TOMBSTONE_DAYS = 60

const stamp = (item) => item.updatedAt ?? item.createdAt ?? 0

function mergeList(a, b, removed) {
  const byId = new Map(a.map((item) => [item.id, item]))
  for (const item of b) {
    const mine = byId.get(item.id)
    if (!mine || stamp(item) > stamp(mine)) byId.set(item.id, item)
  }
  return [...byId.values()].filter((item) => !(removed[item.id] >= stamp(item)))
}

export function mergeRemoved(a = {}, b = {}, now = Date.now()) {
  const out = {}
  const cutoff = now - TOMBSTONE_DAYS * 86400000
  for (const [id, at] of [...Object.entries(a), ...Object.entries(b)]) if (at > cutoff && !(out[id] >= at)) out[id] = at
  return out
}

export function mergeData(local, remote, now = Date.now()) {
  const removed = mergeRemoved(local.removed, remote.removed, now)
  const imports = new Map([...remote.imports, ...local.imports].map((i) => [i.id, i]))
  return normalizeData({
    agencies: mergeList(local.agencies, remote.agencies, removed),
    projects: mergeList(local.projects, remote.projects, removed),
    tasks: mergeList(local.tasks, remote.tasks, removed),
    notes: mergeList(local.notes, remote.notes, removed),
    imports: [...imports.values()],
    removed,
  })
}

// Stable text form for "did anything change?" checks.
export const fingerprint = (data) => JSON.stringify(data)
