import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeData, mergeRemoved } from '../src/lib/sync.js'
import { emptyData, normalizeData } from '../src/lib/workspace.js'

const base = () => {
  const d = emptyData()
  d.projects.push({ id: 'p1', agencyId: 'freelance', name: 'Acme', createdAt: 1, updatedAt: 1 })
  d.tasks.push({ id: 't1', projectId: 'p1', title: 'Old', status: 'Inbox', createdAt: 1, updatedAt: 1 })
  return normalizeData(d)
}

test('the newer copy of an item wins, from either side', () => {
  const local = base()
  const remote = base()
  local.tasks[0] = { ...local.tasks[0], title: 'Local edit', updatedAt: 5 }
  remote.projects[1] = { ...remote.projects[1], name: 'Acme Inc', updatedAt: 7 }
  const m = mergeData(local, remote, 10)
  assert.equal(m.tasks[0].title, 'Local edit')
  assert.equal(m.projects.find((p) => p.id === 'p1').name, 'Acme Inc')
})

test('items added on both sides are all kept', () => {
  const local = base()
  const remote = base()
  local.tasks.push({ ...local.tasks[0], id: 't2', title: 'From laptop' })
  remote.notes.push({ id: 'n1', projectId: 'p1', title: 'From phone', body: '', createdAt: 3, updatedAt: 3 })
  const m = mergeData(local, remote, 10)
  assert.deepEqual(m.tasks.map((t) => t.id).sort(), ['t1', 't2'])
  assert.equal(m.notes.length, 1)
})

test('a deletion on one side wins over an older copy on the other', () => {
  const local = base()
  const remote = base()
  local.tasks = []
  local.removed = { t1: 4 }
  const m = mergeData(local, remote, 10)
  assert.equal(m.tasks.length, 0)
  assert.equal(m.removed.t1, 4)
})

test('an edit made after the deletion brings the item back', () => {
  const local = base()
  local.tasks = []
  local.removed = { t1: 4 }
  const remote = base()
  remote.tasks[0] = { ...remote.tasks[0], updatedAt: 6 }
  assert.equal(mergeData(local, remote, 10).tasks.length, 1)
})

test('tombstones expire after 60 days', () => {
  const now = 100 * 86400000
  assert.deepEqual(Object.keys(mergeRemoved({ old: 1, fresh: now - 1000 }, {}, now)), ['fresh'])
})

test('import history is merged so files are never applied twice', () => {
  const local = base()
  const remote = base()
  local.imports = [{ id: 'a.json' }]
  remote.imports = [{ id: 'b.json' }]
  assert.deepEqual(mergeData(local, remote).imports.map((i) => i.id).sort(), ['a.json', 'b.json'])
})
