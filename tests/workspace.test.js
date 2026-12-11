import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyImport, emptyData, isValidBackup, mainProjectId, migrateV1, normalizeData, readBackupData, validateImport } from '../src/lib/workspace.js'

test('emptyData has the three agencies and the IDE workspace project', () => {
  const d = emptyData()
  assert.deepEqual(d.agencies.map((a) => a.name), ['Project 111', 'IDE', 'Freelance'])
  assert.deepEqual(d.projects.map((p) => p.id), ['ide-main'])
  assert.equal(d.agencies.find((a) => a.id === 'freelance').unit, 'client')
})

test('normalizeData drops tasks and notes whose project is gone', () => {
  const d = normalizeData({ ...emptyData(), tasks: [{ title: 'x', projectId: 'nope' }, { title: 'y', projectId: 'ide-main' }], notes: [{ body: 'n', projectId: 'nope' }] })
  assert.deepEqual(d.tasks.map((t) => t.title), ['y'])
  assert.equal(d.notes.length, 0)
})

test('migrateV1 maps agency/client strings to projects and skips the old examples', () => {
  const d = migrateV1([
    { id: 1, title: 'Update the homepage hero section', agency: 'Northstar Studio', client: 'Aperture', status: 'Inbox' },
    { id: 2, title: 'Real work', agency: 'freelance', client: 'Acme', status: 'Waiting' },
    { id: 3, title: 'More work', agency: 'Freelance', client: 'acme', status: 'Inbox' },
    { id: 4, title: 'IDE thing', agency: 'IDE', client: 'whatever', status: 'Inbox' },
  ])
  assert.equal(d.agencies.length, 3)
  assert.deepEqual(d.tasks.map((t) => t.title), ['Real work', 'More work', 'IDE thing'])
  const acme = d.projects.find((p) => p.name === 'Acme')
  assert.equal(acme.agencyId, 'freelance')
  assert.equal(d.tasks.filter((t) => t.projectId === acme.id).length, 2)
  assert.equal(d.tasks[2].projectId, 'ide-main')
})

test('backups: v1 and v2 are both accepted', () => {
  assert.equal(isValidBackup({ tasks: [{ title: 'a', client: 'b', agency: 'c', status: 'Done' }] }), true)
  assert.equal(isValidBackup({ tasks: [{ title: 'a', client: 'b', agency: 'c', status: 'Later' }] }), false)
  assert.equal(isValidBackup({ version: 2, ...emptyData() }), true)
  assert.equal(isValidBackup(null), false)
  assert.equal(readBackupData({ tasks: [{ title: 'a', client: 'b', agency: 'Freelance', status: 'Done' }] }).tasks.length, 1)
})

test('validateImport explains what is wrong', () => {
  assert.match(validateImport({}), /items/)
  assert.match(validateImport({ items: [{ type: 'task', agency: 'IDE' }] }), /title/)
  assert.match(validateImport({ items: [{ type: 'idea', agency: 'IDE' }] }), /type/)
  assert.equal(validateImport({ items: [{ type: 'note', agency: 'IDE', body: 'hi' }] }), '')
})

test('applyImport creates projects, skips duplicates, and is idempotent per file', () => {
  const file = {
    items: [
      { type: 'task', agency: 'Freelance', project: 'Acme', title: 'Fix header', priority: 'High', date: '2026-12-20', steps: ['one', 'two'] },
      { type: 'task', agency: 'freelance', project: 'acme', title: 'fix header' },
      { type: 'task', agency: 'IDE', title: 'IDE task' },
      { type: 'note', agency: 'Project 111', project: 'Launch', title: 'Call notes', body: 'They want blue.' },
    ],
  }
  const { data, result } = applyImport(emptyData(), 'a.json', file, 5000)
  assert.equal(result.tasks, 2)
  assert.equal(result.notes, 1)
  assert.equal(result.skipped, 1)
  assert.deepEqual(result.projects.sort(), ['Acme', 'Launch'])
  const fix = data.tasks.find((t) => t.title === 'Fix header')
  assert.equal(fix.priority, 'High')
  assert.equal(fix.steps.length, 2)
  assert.equal('agency' in fix || 'project' in fix || 'type' in fix, false)
  assert.equal(data.tasks.find((t) => t.title === 'IDE task').projectId, mainProjectId({ id: 'ide' }))

  assert.equal(applyImport(data, 'a.json', file).result.alreadyApplied, true)
  const again = applyImport(data, 'b.json', file)
  assert.equal(again.result.tasks, 0)
  assert.equal(again.result.skipped, 4)
})

test('applyImport creates an unknown agency instead of losing the item', () => {
  const { data } = applyImport(emptyData(), 'c.json', { items: [{ type: 'task', agency: 'New Co', project: 'Site', title: 'Hello' }] })
  assert.ok(data.agencies.some((a) => a.name === 'New Co'))
})
