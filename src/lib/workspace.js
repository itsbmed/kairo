// The whole workspace: agencies → projects → tasks and notes. Plain JS, covered by `npm test`.
//
// An agency either holds many projects (Project 111, Freelance) or is a single workspace (IDE).
// A single agency still has exactly one project behind the scenes, so tasks and notes always
// belong to a project and the rest of the app needs no special cases.
import { STATUSES, newId, normalizeTask } from './tasks.js'

export const DATA_VERSION = 2

export const DEFAULT_AGENCIES = [
  { id: 'project-111', name: 'Project 111', single: false, unit: 'project' },
  { id: 'ide', name: 'IDE', single: true, unit: 'project' },
  { id: 'freelance', name: 'Freelance', single: false, unit: 'client' },
]

// Titles of the example requests earlier versions showed on first visit. They are left out when
// old data is migrated, so the real workspace starts clean.
const EXAMPLE_TITLES = new Set([
  'Update the homepage hero section',
  'Fix the contact form confirmation',
  'Add the new product photography',
  'Review feedback on the about page',
  'Adjust navigation on mobile',
])

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

export const mainProjectId = (agency) => `${agency.id}-main`

export function emptyData() {
  return normalizeData({ agencies: DEFAULT_AGENCIES.map((a) => ({ ...a })) })
}

export function normalizeNote(raw, now = Date.now()) {
  return {
    id: raw.id ?? newId(),
    projectId: String(raw.projectId ?? ''),
    title: String(raw.title ?? ''),
    body: String(raw.body ?? ''),
    pinned: !!raw.pinned,
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? raw.createdAt ?? now,
  }
}

function normalizeAgency(raw) {
  return {
    id: String(raw.id ?? newId()),
    name: String(raw.name ?? 'Agency'),
    single: !!raw.single,
    unit: raw.unit === 'client' ? 'client' : 'project',
  }
}

function normalizeProject(raw, now = Date.now()) {
  const createdAt = raw.createdAt ?? now
  return { id: String(raw.id ?? newId()), agencyId: String(raw.agencyId ?? ''), name: String(raw.name ?? ''), createdAt, updatedAt: raw.updatedAt ?? createdAt }
}

// Fills gaps and repairs links: every single agency gets its project, and anything pointing at a
// missing project is dropped rather than left floating.
export function normalizeData(raw = {}) {
  const agencies = (Array.isArray(raw.agencies) && raw.agencies.length ? raw.agencies : DEFAULT_AGENCIES).map(normalizeAgency)
  const agencyIds = new Set(agencies.map((a) => a.id))
  const projects = (Array.isArray(raw.projects) ? raw.projects : []).map((p) => normalizeProject(p)).filter((p) => agencyIds.has(p.agencyId))
  for (const a of agencies.filter((a) => a.single)) {
    const id = mainProjectId(a)
    if (!projects.some((p) => p.id === id)) projects.push(normalizeProject({ id, agencyId: a.id, name: a.name, createdAt: 0 }))
  }
  const projectIds = new Set(projects.map((p) => p.id))
  return {
    version: DATA_VERSION,
    agencies,
    projects,
    tasks: (Array.isArray(raw.tasks) ? raw.tasks : []).map((t) => normalizeTask(t)).filter((t) => projectIds.has(t.projectId)),
    notes: (Array.isArray(raw.notes) ? raw.notes : []).map((n) => normalizeNote(n)).filter((n) => projectIds.has(n.projectId)),
    imports: Array.isArray(raw.imports) ? raw.imports.filter((i) => i && typeof i.id === 'string') : [],
    // Deleted ids with the time they were deleted, so a sync doesn't bring them back (see sync.js).
    removed: Object.fromEntries(Object.entries(raw.removed && typeof raw.removed === 'object' ? raw.removed : {}).filter(([, at]) => typeof at === 'number')),
  }
}

// ---------- Lookups that create what is missing ----------
// Both work on a data object you own (a copy), and add an agency or project when none matches.

export function ensureAgency(data, name) {
  const found = data.agencies.find((a) => same(a.name, name))
  if (found) return found
  const agency = normalizeAgency({ id: newId(), name: name.trim(), single: false, unit: 'project' })
  data.agencies.push(agency)
  return agency
}

export function ensureProject(data, agency, name) {
  if (agency.single) return data.projects.find((p) => p.id === mainProjectId(agency))
  const clean = (name ?? '').trim()
  if (!clean) return null
  const found = data.projects.find((p) => p.agencyId === agency.id && same(p.name, clean))
  if (found) return found
  const project = normalizeProject({ agencyId: agency.id, name: clean })
  data.projects.push(project)
  return project
}

// ---------- Migration from v1 (flat requests with agency/client strings) ----------

export function migrateV1(tasks) {
  const data = emptyData()
  for (const raw of tasks) {
    if (!raw || EXAMPLE_TITLES.has(raw.title)) continue
    const agency = ensureAgency(data, raw.agency || 'Freelance')
    const project = ensureProject(data, agency, raw.client || 'General')
    data.tasks.push(normalizeTask({ ...raw, projectId: project.id }))
  }
  return normalizeData(data)
}

// ---------- Backups ----------

export function isValidBackup(data) {
  if (!data || !Array.isArray(data.tasks)) return false
  if (data.version >= 2) return Array.isArray(data.agencies) && Array.isArray(data.projects)
  return data.tasks.every((t) => t && typeof t.title === 'string' && typeof t.client === 'string' && typeof t.agency === 'string' && STATUSES.includes(t.status))
}

export function readBackupData(data) {
  return data.version >= 2 ? normalizeData(data) : migrateV1(data.tasks)
}

// ---------- Import inbox ----------
// Files dropped into `inbox/` look like:
// { "items": [ { "type": "task", "agency": "Freelance", "project": "Acme", "title": "…", … },
//              { "type": "note", "agency": "IDE", "title": "…", "body": "…" } ] }

export function validateImport(file) {
  if (!file || !Array.isArray(file.items)) return 'The file needs an "items" list.'
  for (const [i, item] of file.items.entries()) {
    if (!item || !['task', 'note'].includes(item.type)) return `Item ${i + 1} needs "type": "task" or "note".`
    if (typeof item.agency !== 'string' || !item.agency.trim()) return `Item ${i + 1} needs an "agency".`
    if (item.type === 'task' && !String(item.title ?? '').trim()) return `Item ${i + 1} is a task without a title.`
    if (item.type === 'note' && !String(item.title ?? '').trim() && !String(item.body ?? '').trim()) return `Item ${i + 1} is an empty note.`
  }
  return ''
}

// Applies an import to a copy of the data. Tasks whose title already exists in the same project
// are skipped, so dropping the same file twice does no harm.
export function applyImport(source, id, file, now = Date.now()) {
  const data = JSON.parse(JSON.stringify(source)) // plain copy; the store hands in Vue proxies
  const result = { tasks: 0, notes: 0, skipped: 0, projects: [], places: [] }
  if (data.imports.some((i) => i.id === id)) return { data, result: { ...result, alreadyApplied: true } }

  const known = data.projects.length
  const places = new Set()
  for (const item of file.items) {
    const agency = ensureAgency(data, item.agency)
    const project = ensureProject(data, agency, item.project) ?? ensureProject(data, agency, 'General')
    places.add(agency.single ? agency.name : `${agency.name} › ${project.name}`)

    if (item.type === 'task') {
      const title = String(item.title).trim()
      if (data.tasks.some((t) => t.projectId === project.id && same(t.title, title))) {
        result.skipped++
        continue
      }
      const { type, agency: _agency, project: _project, ...fields } = item
      const steps = (Array.isArray(item.steps) ? item.steps : []).map((s) => (typeof s === 'string' ? { text: s } : s))
      data.tasks.unshift(normalizeTask({ ...fields, id: newId(), title, steps, projectId: project.id, createdAt: now, updatedAt: now }, now))
      result.tasks++
    } else {
      const title = String(item.title ?? '').trim()
      const body = String(item.body ?? '').trim()
      if (data.notes.some((n) => n.projectId === project.id && same(n.title, title) && n.body.trim() === body)) {
        result.skipped++
        continue
      }
      data.notes.unshift(normalizeNote({ projectId: project.id, title, body, pinned: item.pinned, createdAt: now }, now))
      result.notes++
    }
  }
  result.projects = data.projects.slice(known).map((p) => p.name)
  result.places = [...places]
  data.imports.push({ id, at: now, tasks: result.tasks, notes: result.notes, skipped: result.skipped })
  return { data, result }
}
