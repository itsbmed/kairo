// The workspace store: agencies, projects, tasks and notes, saved to this browser and, when the
// cloud is set up, synced by useCloud.js. Data from the first version (`kairo-tasks-v1`) is migrated once.
import { computed, ref, watch } from 'vue'
import { read, write } from '../lib/storage.js'
import { localDate, newId, normalizeTask } from '../lib/tasks.js'
import { applyImport, emptyData, isValidBackup, mainProjectId, migrateV1, normalizeData, normalizeNote, readBackupData } from '../lib/workspace.js'

const KEY = 'kairo-data-v2'
const LEGACY_KEY = 'kairo-tasks-v1'

function load() {
  const stored = read(KEY, null)
  if (stored) return normalizeData(stored)
  const legacy = read(LEGACY_KEY, null)
  return Array.isArray(legacy) ? migrateV1(legacy) : emptyData()
}

const data = ref(load())
const saveFailed = ref(false)
// Set by changes that must replace the cloud copy instead of merging with it: restoring a backup
// or undoing a bulk change. useCloud.js clears it after the next upload.
const overwriteCloud = ref(read('kairo-overwrite-cloud', false))
watch(overwriteCloud, (value) => write('kairo-overwrite-cloud', value))

watch(data, (value) => (saveFailed.value = !write(KEY, value)), { deep: true, immediate: true })

// ---------- Lookups ----------
const tasks = computed(() => data.value.tasks)
const notes = computed(() => data.value.notes)
const agencies = computed(() => data.value.agencies)
const projectById = computed(() => new Map(data.value.projects.map((p) => [p.id, p])))
const agencyById = computed(() => new Map(data.value.agencies.map((a) => [a.id, a])))

const projectsOf = (agencyId) =>
  data.value.projects.filter((p) => p.agencyId === agencyId).sort((a, b) => a.name.localeCompare(b.name))

// Where a project lives, for labels like "Freelance › Acme" (or just "IDE").
function placeOf(projectId) {
  const project = projectById.value.get(projectId)
  const agency = project && agencyById.value.get(project.agencyId)
  if (!project || !agency) return { project, agency, label: '' }
  return { project, agency, label: agency.single ? agency.name : `${agency.name} › ${project.name}` }
}

const tags = computed(() => [...new Set(data.value.tasks.map((t) => t.tag.trim()).filter(Boolean))].sort())

// ---------- Tasks ----------
const findTask = (id) => data.value.tasks.find((t) => t.id === id)

function addTask(fields) {
  const now = Date.now()
  const task = normalizeTask({ ...fields, createdAt: now, updatedAt: now }, now)
  data.value.tasks.unshift(task)
  return task
}

function updateTask(id, fields) {
  const i = data.value.tasks.findIndex((t) => t.id === id)
  if (i === -1) return
  const prev = data.value.tasks[i]
  const next = { ...prev, ...fields, updatedAt: Date.now() }
  if (next.status !== prev.status) next.activityDate = localDate()
  // Remember where a task came from, so un-completing puts it back there.
  if (next.status === 'Done' && prev.status !== 'Done') next.prevStatus = prev.status
  data.value.tasks[i] = next
}

const setStatus = (id, status) => updateTask(id, { status })

// Returns the previous status so callers can offer an undo.
function toggleDone(id) {
  const t = findTask(id)
  if (!t) return
  const before = t.status
  setStatus(id, t.status === 'Done' ? t.prevStatus || 'Inbox' : 'Done')
  return before
}

// Deleted ids are remembered (tombstones), so syncing with another device doesn't bring them back.
function bury(ids) {
  const now = Date.now()
  for (const id of ids) data.value.removed[id] = now
}

// Removing returns a function that puts things back. The restored item counts as just edited,
// so it outranks its own tombstone on other devices.
function removeFrom(list, id) {
  const i = list.findIndex((x) => x.id === id)
  if (i === -1) return () => {}
  const [removed] = list.splice(i, 1)
  bury([id])
  return () => {
    delete data.value.removed[id]
    list.splice(Math.min(i, list.length), 0, { ...removed, updatedAt: Date.now() })
  }
}

const removeTask = (id) => removeFrom(data.value.tasks, id)

// ---------- Notes ----------
function addNote(fields) {
  const note = normalizeNote({ ...fields, id: newId(), createdAt: Date.now() })
  data.value.notes.unshift(note)
  return note
}

function updateNote(id, fields) {
  const i = data.value.notes.findIndex((n) => n.id === id)
  if (i !== -1) data.value.notes[i] = { ...data.value.notes[i], ...fields, updatedAt: Date.now() }
}

const removeNote = (id) => removeFrom(data.value.notes, id)

// ---------- Projects ----------
function addProject(agencyId, name) {
  const clean = name.trim()
  const existing = data.value.projects.find((p) => p.agencyId === agencyId && p.name.toLowerCase() === clean.toLowerCase())
  if (existing) return existing
  const now = Date.now()
  const project = { id: newId(), agencyId, name: clean, createdAt: now, updatedAt: now }
  data.value.projects.push(project)
  return project
}

function renameProject(id, name) {
  const p = projectById.value.get(id)
  if (!p || !name.trim()) return
  p.name = name.trim()
  p.updatedAt = Date.now()
}

// Deletes a project with its tasks and notes. The undo restores all three.
function removeProject(id) {
  return snapshot(() => {
    bury([id, ...data.value.tasks.filter((t) => t.projectId === id).map((t) => t.id), ...data.value.notes.filter((n) => n.projectId === id).map((n) => n.id)])
    data.value.projects = data.value.projects.filter((p) => p.id !== id)
    data.value.tasks = data.value.tasks.filter((t) => t.projectId !== id)
    data.value.notes = data.value.notes.filter((n) => n.projectId !== id)
  })
}

// Runs a change and returns an undo that restores the data from before it. The restored copy
// replaces the cloud's on the next sync, since it is exactly the state the user wants back.
function snapshot(change) {
  const before = JSON.parse(JSON.stringify(data.value))
  change()
  return () => {
    data.value = normalizeData(before)
    overwriteCloud.value = true
  }
}

// ---------- Imports and backups ----------
function importFile(id, file) {
  let result
  const undo = snapshot(() => {
    const applied = applyImport(data.value, id, file)
    data.value = applied.data
    result = applied.result
  })
  return { result, undo }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify({ ...data.value, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kairo-backup-${localDate()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// Reads a backup file (this version or the first one). Throws if it isn't a Kairo backup.
async function readBackup(file) {
  let parsed
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('invalid')
  }
  if (!isValidBackup(parsed)) throw new Error('invalid')
  return readBackupData(parsed)
}

function replaceAll(next) {
  const undo = snapshot(() => (data.value = next))
  overwriteCloud.value = true
  return undo
}

// Used by the cloud sync to take over a newer copy without counting it as a local change.
function setFromCloud(next) {
  data.value = normalizeData(next)
}

export function useWorkspace() {
  return {
    data,
    tasks,
    notes,
    agencies,
    projectById,
    agencyById,
    projectsOf,
    placeOf,
    mainProjectId,
    tags,
    saveFailed,
    findTask,
    addTask,
    updateTask,
    setStatus,
    toggleDone,
    removeTask,
    addNote,
    updateNote,
    removeNote,
    addProject,
    renameProject,
    removeProject,
    importFile,
    exportBackup,
    readBackup,
    replaceAll,
    overwriteCloud,
    setFromCloud,
  }
}
