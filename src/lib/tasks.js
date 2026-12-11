// Request model and pure helpers. No Vue, no DOM, so everything here is covered by `npm test`.

export const STATUSES = ['Inbox', 'In progress', 'Waiting', 'Done']
export const PRIORITIES = ['Extra high', 'High', 'Medium', 'Normal', 'Low']
const PRIORITY_RANK = { 'Extra high': 0, High: 1, Medium: 2, Normal: 3, Low: 4 }

export const statusKey = (status) => status.toLowerCase().replace(' ', '-')

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export const blankTask = () => ({
  title: '',
  description: '',
  projectId: '',
  status: 'Inbox',
  priority: 'Medium',
  date: '',
  tag: '',
  steps: [],
})

// Brings stored or imported records up to the current shape. Old records used numeric ids
// (Date.now()), so those double as the creation time. The v1 `agency`/`client` strings are
// dropped here; `migrateV1` in workspace.js turns them into projects first.
export function normalizeTask(raw, now = Date.now()) {
  const { agency, client, ...rest } = raw
  const t = { ...blankTask(), ...rest }
  t.id = raw.id ?? newId()
  t.status = STATUSES.includes(t.status) ? t.status : 'Inbox'
  t.priority = PRIORITIES.includes(t.priority) ? t.priority : 'Medium'
  t.steps = Array.isArray(t.steps)
    ? t.steps.filter((s) => s && typeof s.text === 'string').map((s) => ({ id: s.id ?? newId(), text: s.text, done: !!s.done }))
    : []
  t.createdAt = raw.createdAt ?? (typeof raw.id === 'number' && raw.id > 1e12 ? raw.id : now)
  t.updatedAt = raw.updatedAt ?? t.createdAt
  t.activityDate = raw.activityDate || localDate(new Date(t.createdAt))
  for (const key of ['title', 'description', 'projectId', 'date', 'tag']) t[key] = String(t[key] ?? '')
  return t
}

export function validateTask(t) {
  const errors = {}
  if (!t.title.trim()) errors.title = 'Give the request a short title.'
  if (!t.projectId) errors.projectId = 'Pick where this belongs.'
  return errors
}

// ---------- Dates ----------
// Dates are plain 'YYYY-MM-DD' strings in local time, so string comparison is date comparison.

export function localDate(d = new Date()) {
  return d.toLocaleDateString('en-CA')
}

export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + n)
  return localDate(d)
}

export function daysBetween(from, to) {
  return Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000)
}

// Label and tone for a due date relative to today.
export function dueInfo(date, today, done = false) {
  if (!date) return { label: 'No date', tone: 'none' }
  const diff = daysBetween(today, date)
  const d = new Date(`${date}T12:00:00`)
  const short = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (done) return { label: short, tone: 'done' }
  if (diff < 0) return { label: diff === -1 ? 'Yesterday' : `${-diff} days late`, tone: 'overdue' }
  if (diff === 0) return { label: 'Today', tone: 'today' }
  if (diff === 1) return { label: 'Tomorrow', tone: 'soon' }
  if (diff < 7) return { label: d.toLocaleDateString('en-US', { weekday: 'long' }), tone: 'soon' }
  return { label: short, tone: 'later' }
}

// ---------- Views ----------

export const STATUS_FILTERS = ['Open', ...STATUSES, 'All']

export function matchesStatus(t, filter) {
  if (filter === 'All') return true
  if (filter === 'Open') return t.status !== 'Done'
  return t.status === filter
}

// `extra` carries text that lives outside the task, like its project and agency names.
export function matchesQuery(t, query, extra = []) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [t.title, t.description, t.tag, ...extra, ...t.steps.map((s) => s.text)].some((x) => (x || '').toLowerCase().includes(q))
}

export const SORTS = { due: 'Due date', priority: 'Priority', recent: 'Recently added' }

const byDue = (a, b) => (a.date || '9999').localeCompare(b.date || '9999')
const byPriority = (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
const byRecent = (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)

// Each sort falls back to the others so the order is stable and meaningful. Done work sinks.
export function sortTasks(list, sort) {
  const chain = { due: [byDue, byPriority, byRecent], priority: [byPriority, byDue, byRecent], recent: [byRecent] }[sort] ?? [byDue]
  return [...list].sort((a, b) => {
    const done = (a.status === 'Done') - (b.status === 'Done')
    if (done) return done
    for (const cmp of chain) {
      const r = cmp(a, b)
      if (r) return r
    }
    return 0
  })
}

export function summarize(list, today) {
  const open = list.filter((t) => t.status !== 'Done')
  const week = addDays(today, 7)
  return {
    open: open.length,
    overdue: open.filter((t) => t.date && t.date < today),
    dueToday: open.filter((t) => t.date === today),
    upcoming: open.filter((t) => t.date && t.date > today && t.date <= week).sort(byDue),
    waiting: open.filter((t) => t.status === 'Waiting'),
    inProgress: open.filter((t) => t.status === 'In progress').length,
    done: list.length - open.length,
  }
}

// Stable colour slot for a name, so an agency or client keeps its colour when the list changes.
export function hueFor(name, slots = 6) {
  let h = 0
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % slots
}

export function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}
