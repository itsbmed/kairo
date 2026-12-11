import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addDays,
  daysBetween,
  dueInfo,
  hueFor,
  initials,
  matchesQuery,
  matchesStatus,
  normalizeTask,
  sortTasks,
  summarize,
  validateTask,
} from '../src/lib/tasks.js'

const today = '2026-12-11'
const task = (over) => normalizeTask({ title: 'T', projectId: 'p1', ...over }, 1000)

test('normalizeTask migrates v1 records', () => {
  const t = normalizeTask({ id: 1765000000000, title: 'Old', client: 'C', agency: 'A', status: 'Weird', priority: 'Urgent' })
  assert.equal(t.id, 1765000000000)
  assert.equal(t.createdAt, 1765000000000)
  assert.equal(t.status, 'Inbox')
  assert.equal(t.priority, 'Medium')
  assert.deepEqual(t.steps, [])
  assert.equal(t.date, '')
  assert.equal('agency' in t || 'client' in t, false)
})

test('normalizeTask keeps valid steps and drops broken ones', () => {
  const t = normalizeTask({ title: 'x', client: 'c', agency: 'a', steps: [{ text: 'a', done: 1 }, null, { nope: true }] })
  assert.equal(t.steps.length, 1)
  assert.equal(t.steps[0].done, true)
  assert.ok(t.steps[0].id)
})

test('validateTask rejects whitespace-only titles and a missing project', () => {
  const errors = validateTask(task({ title: '   ', projectId: '' }))
  assert.deepEqual(Object.keys(errors).sort(), ['projectId', 'title'])
  assert.deepEqual(validateTask(task()), {})
})

test('date helpers cross month and year boundaries', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3)
})

test('dueInfo tones', () => {
  assert.equal(dueInfo('', today).tone, 'none')
  assert.deepEqual(dueInfo('2026-12-10', today), { label: 'Yesterday', tone: 'overdue' })
  assert.deepEqual(dueInfo('2026-12-08', today), { label: '3 days late', tone: 'overdue' })
  assert.deepEqual(dueInfo(today, today), { label: 'Today', tone: 'today' })
  assert.deepEqual(dueInfo('2026-12-12', today), { label: 'Tomorrow', tone: 'soon' })
  assert.deepEqual(dueInfo('2026-12-14', today), { label: 'Monday', tone: 'soon' })
  assert.deepEqual(dueInfo('2026-12-25', today), { label: 'Dec 25', tone: 'later' })
  assert.equal(dueInfo('2026-12-01', today, true).tone, 'done')
})

test('status filters', () => {
  const done = task({ status: 'Done' })
  const waiting = task({ status: 'Waiting' })
  assert.equal(matchesStatus(done, 'Open'), false)
  assert.equal(matchesStatus(waiting, 'Open'), true)
  assert.equal(matchesStatus(done, 'All'), true)
  assert.equal(matchesStatus(waiting, 'Waiting'), true)
})

test('search looks into checklist steps', () => {
  const t = task({ steps: [{ text: 'Send preview link' }] })
  assert.equal(matchesQuery(t, 'preview'), true)
  assert.equal(matchesQuery(t, '  '), true)
  assert.equal(matchesQuery(t, 'invoice'), false)
  assert.equal(matchesQuery(t, 'acme', ['Acme Corp']), true)
})

test('sortTasks: due first, undated after, done last', () => {
  const list = [
    task({ id: 'done', status: 'Done', date: '2026-12-01' }),
    task({ id: 'none', date: '' }),
    task({ id: 'late', date: '2026-12-20', priority: 'High' }),
    task({ id: 'early', date: '2026-12-12', priority: 'Low' }),
  ]
  assert.deepEqual(sortTasks(list, 'due').map((t) => t.id), ['early', 'late', 'none', 'done'])
  assert.deepEqual(sortTasks(list, 'priority').map((t) => t.id), ['late', 'none', 'early', 'done'])
})

test('summarize', () => {
  const s = summarize(
    [
      task({ date: '2026-12-09' }),
      task({ date: today }),
      task({ date: '2026-12-15', status: 'Waiting' }),
      task({ date: '2026-12-30' }),
      task({ status: 'Done', date: '2026-12-01' }),
    ],
    today,
  )
  assert.equal(s.open, 4)
  assert.equal(s.overdue.length, 1)
  assert.equal(s.dueToday.length, 1)
  assert.equal(s.upcoming.length, 1)
  assert.equal(s.waiting.length, 1)
  assert.equal(s.done, 1)
})

test('identity helpers', () => {
  assert.equal(hueFor('Northstar Studio'), hueFor('  northstar studio '))
  assert.equal(initials('Maison Sol'), 'MS')
  assert.equal(initials('Onda'), 'O')
  assert.equal(initials(''), '?')
})

test('priority ordering includes extra high and normal', () => {
  const list = ['Low', 'Normal', 'Medium', 'High', 'Extra high'].map((priority) => task({ priority }))
  assert.deepEqual(sortTasks(list, 'priority').map((t) => t.priority), ['Extra high', 'High', 'Medium', 'Normal', 'Low'])
})

test('existing deadlines and activity dates survive normalization', () => {
  const t = task({ date: '2026-12-20', activityDate: '2026-12-12', priority: 'Extra high' })
  assert.equal(t.date, '2026-12-20')
  assert.equal(t.activityDate, '2026-12-12')
  assert.equal(t.priority, 'Extra high')
  assert.equal(daysBetween('2026-12-11', t.date), 9)
})
