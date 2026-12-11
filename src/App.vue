<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { Check, ListTodo, Menu, NotebookPen, Pencil, Plus, Search, SearchX, Sparkles, Trash2, X } from 'lucide-vue-next'
import { STATUS_FILTERS, matchesQuery, matchesStatus, sortTasks, summarize } from './lib/tasks.js'
import { startBridge } from './composables/useBridge.js'
import { startCloud } from './composables/useCloud.js'
import { usePrefs } from './composables/usePrefs.js'
import { go, linkTo, useRoute } from './composables/useRoute.js'
import { useToast } from './composables/useToast.js'
import { useToday } from './composables/useToday.js'
import { useWorkspace } from './composables/useWorkspace.js'
import AppSidebar from './components/AppSidebar.vue'
import NoteDrawer from './components/NoteDrawer.vue'
import NotesPanel from './components/NotesPanel.vue'
import OverviewPanel from './components/OverviewPanel.vue'
import ProjectGrid from './components/ProjectGrid.vue'
import RequestBoard from './components/RequestBoard.vue'
import RequestDrawer from './components/RequestDrawer.vue'
import RequestList from './components/RequestList.vue'
import RequestToolbar from './components/RequestToolbar.vue'
import ThemeToggle from './components/ThemeToggle.vue'
import ToastHost from './components/ToastHost.vue'

const ws = useWorkspace()
const prefs = usePrefs()
const route = useRoute()
const today = useToday()
const { show } = useToast()

const query = ref('')
const mobileNav = ref(false)
const drawer = ref(null) // { id } to edit a task, { defaults } to create one
const noteDrawer = ref(null) // { id }
const toolbar = ref(null)

// ---------- Where we are ----------
const project = computed(() => (route.value.name === 'project' ? ws.projectById.value.get(route.value.id) : null))
const agency = computed(() => {
  if (route.value.name === 'agency') return ws.agencyById.value.get(route.value.id)
  if (route.value.name === 'project') return project.value && ws.agencyById.value.get(project.value.agencyId)
  return null
})
const page = computed(() => (project.value && agency.value ? 'project' : agency.value && route.value.name === 'agency' ? 'agency' : 'home'))
const tab = computed(() => route.value.tab ?? 'tasks')

// Unknown links (a deleted project, an old bookmark) fall back home; a single agency opens its workspace.
watchEffect(() => {
  const r = route.value
  if (r.name === 'project' && !project.value) go(linkTo.home(), { replace: true })
  else if (r.name === 'agency' && !agency.value) go(linkTo.home(), { replace: true })
  else if (r.name === 'agency' && agency.value.single) go(linkTo.project(ws.mainProjectId(agency.value)), { replace: true })
})

// A search belongs to the page it was typed on.
watch(
  () => [route.value.name, route.value.id],
  () => {
    query.value = ''
    renaming.value = false
  },
)

// ---------- Derived views ----------
// Tasks carry their place ({ project, agency, label }) so lists can show where they belong.
const withPlace = computed(() => ws.tasks.value.map((t) => ({ ...t, place: ws.placeOf(t.projectId) })))

const scoped = computed(() => {
  if (page.value === 'project') return withPlace.value.filter((t) => t.projectId === project.value.id)
  if (page.value === 'agency') return withPlace.value.filter((t) => t.place.agency?.id === agency.value.id)
  return withPlace.value
})
const searched = computed(() => scoped.value.filter((t) => matchesQuery(t, query.value, [t.place.project?.name ?? '', t.place.agency?.name ?? ''])))
const summary = computed(() => summarize(scoped.value, today.value))
const counts = computed(() => Object.fromEntries(STATUS_FILTERS.map((f) => [f, searched.value.filter((t) => matchesStatus(t, f)).length])))
const visible = computed(() => sortTasks(searched.value.filter((t) => matchesStatus(t, prefs.status)), prefs.sort))
const boardTasks = computed(() => sortTasks(searched.value, prefs.sort))

const agencyProjects = computed(() => (page.value === 'agency' ? ws.projectsOf(agency.value.id) : []))
const projectNotes = computed(() => (page.value === 'project' ? ws.notes.value.filter((n) => n.projectId === project.value.id) : []))

const editingTask = computed(() => (drawer.value?.id != null ? ws.findTask(drawer.value.id) : null))
const editingNote = computed(() => (noteDrawer.value ? ws.notes.value.find((n) => n.id === noteDrawer.value.id) : null))

// ---------- Copy ----------
const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
})
const dateLine = computed(() => new Date(`${today.value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

const title = computed(() => {
  if (page.value === 'project') return agency.value.single ? agency.value.name : project.value.name
  if (page.value === 'agency') return agency.value.name
  return `${greeting.value}.`
})

const subline = computed(() => {
  const s = summary.value
  const parts = []
  if (page.value === 'agency') parts.push(plural(agencyProjects.value.length, agency.value.unit))
  if (s.open) parts.push(plural(s.open, 'open task'))
  if (s.overdue.length) parts.push(`${s.overdue.length} overdue`)
  if (s.dueToday.length) parts.push(`${s.dueToday.length} due today`)
  if (page.value === 'project' && projectNotes.value.length) parts.push(plural(projectNotes.value.length, 'note'))
  if (parts.length) return parts.join(' · ')
  if (page.value === 'project') return 'Nothing here yet. Add a task or write a note.'
  return scoped.value.length ? 'Everything is done. Enjoy the quiet.' : 'No tasks yet. Pick a project in the sidebar to start.'
})

const emptyText = computed(() => {
  if (query.value.trim()) return { title: `No tasks match “${query.value.trim()}”`, body: prefs.status === 'All' ? 'Try another word.' : 'Try another word, or look in all statuses.' }
  if (!scoped.value.length) return { title: 'No tasks yet', body: page.value === 'project' ? 'Add the first one, or send Claude a screenshot to import.' : 'Tasks from every project show up here.' }
  return {
    Open: { title: 'All caught up', body: 'Every task here is done.' },
    Inbox: { title: 'Inbox is clear', body: 'New tasks land here until you start on them.' },
    'In progress': { title: 'Nothing in progress', body: 'Pick something from the inbox to get going.' },
    Waiting: { title: 'Not waiting on anyone', body: 'Tasks that need a client reply show up here.' },
    Done: { title: 'Nothing finished yet', body: 'Completed tasks collect here.' },
    All: { title: 'No tasks', body: '' },
  }[prefs.status]
})

// ---------- Task actions ----------
function openNew(defaults = {}) {
  drawer.value = { defaults: { projectId: page.value === 'project' ? project.value.id : '', ...defaults } }
}

const openEdit = (t) => (drawer.value = { id: t.id })

function onSave(fields) {
  const { place, ...data } = fields
  if (editingTask.value) {
    ws.updateTask(editingTask.value.id, data)
    show('Changes saved')
  } else {
    const t = ws.addTask(data)
    if (!matchesStatus(t, prefs.status)) prefs.status = 'Open'
    const here = page.value === 'project' && t.projectId === project.value.id
    show(here ? 'Task added' : `Task added to ${ws.placeOf(t.projectId).label}`)
  }
  drawer.value = null
}

function onDelete() {
  const t = editingTask.value
  drawer.value = null
  show(`Deleted “${t.title}”`, ws.removeTask(t.id))
}

function onToggle(t) {
  const before = ws.toggleDone(t.id)
  show(before === 'Done' ? `Moved back to ${ws.findTask(t.id).status}` : 'Marked as done', () => ws.setStatus(t.id, before))
}

function onStatus(t, status) {
  const before = t.status
  ws.setStatus(t.id, status)
  show(`Moved to ${status}`, () => ws.setStatus(t.id, before))
}

// ---------- Notes ----------
const onAddNote = (fields) => ws.addNote({ ...fields, projectId: project.value.id })

function onSaveNote(fields) {
  ws.updateNote(noteDrawer.value.id, fields)
  noteDrawer.value = null
}

function onDeleteNote() {
  const n = editingNote.value
  noteDrawer.value = null
  show(n.title ? `Deleted “${n.title}”` : 'Note deleted', ws.removeNote(n.id))
}

// ---------- Projects ----------
function onAddProject(name) {
  go(linkTo.project(ws.addProject(agency.value.id, name).id))
}

const renaming = ref(false)
const newName = ref('')
const renameInput = ref(null)

async function startRename() {
  newName.value = project.value.name
  renaming.value = true
  await nextTick()
  renameInput.value?.select()
}

function confirmRename() {
  if (renaming.value && newName.value.trim()) ws.renameProject(project.value.id, newName.value)
  renaming.value = false
}

function deleteProject() {
  const p = project.value
  const a = agency.value
  const notes = projectNotes.value.length
  if (scoped.value.length + notes && !confirm(`Delete ${p.name} with its ${plural(scoped.value.length, 'task')} and ${plural(notes, 'note')}?`)) return
  const undo = ws.removeProject(p.id)
  go(linkTo.agency(a.id))
  show(`Deleted ${p.name}`, undo)
}

// ---------- Backups ----------
async function onImport(file) {
  try {
    const next = await ws.readBackup(file)
    const undo = ws.replaceAll(next)
    show(`Restored ${plural(next.tasks.length, 'task')} and ${plural(next.notes.length, 'note')}`, undo)
  } catch {
    show('That file isn’t a Kairo backup')
  }
}

function onExport() {
  ws.exportBackup()
  show('Backup downloaded')
}

// ---------- Keyboard ----------
function onKey(e) {
  if (drawer.value || noteDrawer.value || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault()
    openNew()
  } else if (e.key === '/') {
    e.preventDefault()
    if (page.value === 'project' && tab.value === 'notes') document.getElementById('notes-search')?.focus()
    else toolbar.value?.focusSearch()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  startBridge()
  startCloud()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="shell">
    <AppSidebar :open="mobileNav" @close="mobileNav = false" @export="onExport" @import="onImport" />

    <main>
      <header class="topbar">
        <button type="button" class="icon-btn menu" aria-label="Open menu" @click="mobileNav = true"><Menu :size="20" /></button>
        <nav class="crumbs" aria-label="Breadcrumb">
          <a :href="linkTo.home()">Kairo</a>
          <template v-if="page !== 'home'">
            <span class="sep">/</span>
            <a v-if="page === 'project' && !agency.single" :href="linkTo.agency(agency.id)">{{ agency.name }}</a>
            <strong v-else>{{ agency.name }}</strong>
          </template>
          <template v-if="page === 'project' && !agency.single">
            <span class="sep">/</span>
            <strong>{{ project.name }}</strong>
          </template>
        </nav>
        <div class="actions">
          <ThemeToggle />
          <button type="button" class="btn btn-primary" @click="openNew()">
            <Plus :size="17" />
            <span class="label">New task</span>
            <kbd class="hint">N</kbd>
          </button>
        </div>
      </header>

      <div class="content">
        <section class="hero">
          <div class="eyebrow">
            <template v-if="page === 'home'">{{ dateLine }}</template>
            <template v-else-if="page === 'agency'">Agency</template>
            <a v-else-if="!agency.single" :href="linkTo.agency(agency.id)">{{ agency.name }} · {{ agency.unit }}</a>
            <template v-else>Workspace</template>
          </div>
          <div class="title-row">
            <form v-if="renaming" class="rename" @submit.prevent="confirmRename">
              <input ref="renameInput" v-model="newName" aria-label="Name" @keydown.esc="renaming = false" @blur="confirmRename" />
              <button type="submit" class="icon-btn" aria-label="Save name"><Check :size="18" /></button>
            </form>
            <h1 v-else>{{ title }}</h1>
            <div v-if="page === 'project' && !agency.single && !renaming" class="title-actions">
              <button type="button" class="icon-btn" :aria-label="`Rename ${project.name}`" title="Rename" @click="startRename"><Pencil :size="16" /></button>
              <button type="button" class="icon-btn danger" :aria-label="`Delete ${project.name}`" title="Delete" @click="deleteProject"><Trash2 :size="16" /></button>
            </div>
          </div>
          <p>{{ subline }}</p>
        </section>

        <OverviewPanel v-if="page === 'home'" :summary="summary" @open="openEdit" @filter="(f) => ((prefs.layout = 'list'), (prefs.status = f))" />

        <section v-if="page === 'agency'" class="block" :aria-label="agency.unit + 's'">
          <h2>{{ agency.unit === 'client' ? 'Clients' : 'Projects' }}</h2>
          <ProjectGrid :agency="agency" :projects="agencyProjects" :tasks="ws.tasks.value" :notes="ws.notes.value" @add="onAddProject" />
        </section>

        <nav v-if="page === 'project'" class="page-tabs" aria-label="Sections">
          <a :href="linkTo.project(project.id)" :class="{ active: tab === 'tasks' }" :aria-current="tab === 'tasks' ? 'page' : undefined">
            <ListTodo :size="16" /> Tasks <span class="num">{{ summary.open }}</span>
          </a>
          <a :href="linkTo.project(project.id, 'notes')" :class="{ active: tab === 'notes' }" :aria-current="tab === 'notes' ? 'page' : undefined">
            <NotebookPen :size="16" /> Notes <span class="num">{{ projectNotes.length }}</span>
          </a>
          <label v-if="tab === 'notes'" class="notes-search">
            <Search :size="15" aria-hidden="true" />
            <input id="notes-search" v-model="query" type="search" placeholder="Search notes" aria-label="Search notes" @keydown.esc="query = ''" />
            <button v-if="query" type="button" class="clear" aria-label="Clear search" @click="query = ''"><X :size="14" /></button>
          </label>
        </nav>

        <NotesPanel
          v-if="page === 'project' && tab === 'notes'"
          :notes="projectNotes"
          :query="query"
          @add="onAddNote"
          @open="(n) => (noteDrawer = { id: n.id })"
          @pin="(n) => ws.updateNote(n.id, { pinned: !n.pinned })"
        />

        <section v-else class="work" aria-label="Tasks">
          <h2 v-if="page !== 'project'">{{ page === 'home' ? 'All tasks' : 'Tasks' }}</h2>
          <RequestToolbar
            ref="toolbar"
            v-model:query="query"
            v-model:status="prefs.status"
            v-model:sort="prefs.sort"
            v-model:layout="prefs.layout"
            :counts="counts"
          />

          <RequestList v-if="prefs.layout === 'list'" :tasks="visible" :show-project="page !== 'project'" @open="openEdit" @toggle="onToggle" @status="onStatus">
            <div v-if="!visible.length" class="empty">
              <div class="empty-icon"><SearchX v-if="query.trim()" :size="22" /><Sparkles v-else :size="22" /></div>
              <h3>{{ emptyText.title }}</h3>
              <p>{{ emptyText.body }}</p>
              <div class="empty-actions">
                <button v-if="query.trim()" type="button" class="btn" @click="query = ''">Clear search</button>
                <button v-if="query.trim() && prefs.status !== 'All'" type="button" class="btn" @click="prefs.status = 'All'">Show all statuses</button>
                <button v-if="!query.trim()" type="button" class="btn" @click="openNew(['Inbox', 'In progress', 'Waiting', 'Done'].includes(prefs.status) ? { status: prefs.status } : {})">
                  <Plus :size="16" /> New task
                </button>
              </div>
            </div>
          </RequestList>
          <RequestBoard v-else :tasks="boardTasks" :show-project="page !== 'project'" @open="openEdit" @status="onStatus" @add="(status) => openNew({ status })" />
        </section>

        <footer class="foot">
          <span><kbd>N</kbd> new task</span>
          <span><kbd>/</kbd> search</span>
          <span><kbd>Esc</kbd> close</span>
        </footer>
      </div>
    </main>

    <Transition name="drawer">
      <RequestDrawer
        v-if="drawer"
        :key="drawer.id ?? 'new'"
        :task="editingTask"
        :defaults="drawer.defaults"
        @close="drawer = null"
        @save="onSave"
        @delete="onDelete"
      />
    </Transition>
    <Transition name="drawer">
      <NoteDrawer
        v-if="editingNote"
        :key="editingNote.id"
        :note="editingNote"
        :place="ws.placeOf(editingNote.projectId).label"
        @close="noteDrawer = null"
        @save="onSaveNote"
        @delete="onDeleteNote"
      />
    </Transition>
    <button type="button" class="fab btn btn-primary" aria-label="New task" @click="openNew()"><Plus :size="24" /></button>
    <ToastHost />
  </div>
</template>

<style scoped>
main {
  margin-left: var(--sidebar);
  min-width: 0;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 64px;
  padding: 0 40px;
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--bg) 78%, transparent);
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
}

.menu {
  display: none;
  margin-left: -8px;
}

.crumbs {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 13px;
  color: var(--muted);
}

.crumbs a {
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}

.crumbs a:hover {
  color: var(--heading);
}

.crumbs strong {
  color: var(--heading);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sep {
  opacity: 0.5;
}

.actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.content {
  max-width: 1320px;
  margin: 0 auto;
  padding: 40px 40px 32px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 28px;
}

.fab {
  display: none;
}

.hero .eyebrow a {
  color: inherit;
  text-decoration: none;
}

.hero .eyebrow a:hover {
  text-decoration: underline;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 0 6px;
  min-width: 0;
}

.hero h1 {
  min-width: 0;
  font-size: clamp(30px, 4vw, 42px);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.title-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}

.hero:hover .title-actions,
.title-actions:focus-within {
  opacity: 1;
}

.title-actions .danger:hover {
  color: var(--danger);
  background: var(--danger-soft);
}

.rename {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
}

.rename input {
  flex: 1;
  min-width: 0;
  max-width: 640px;
  padding: 0 10px;
  margin-left: -11px;
  border: 1px solid var(--accent-text);
  border-radius: var(--radius-sm);
  background: var(--well);
  color: var(--heading);
  font: 800 clamp(30px, 4vw, 42px) / 1.25 var(--display);
  letter-spacing: -0.04em;
  outline: none;
  box-shadow: var(--focus);
}

.hero p {
  margin: 0;
  font-size: 15px;
  color: var(--text-soft);
}

.block,
.work {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.block h2,
.work h2 {
  font-size: 18px;
}

.page-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  border-bottom: 1px solid var(--line);
}

.page-tabs a {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 14px;
  margin-bottom: -1px;
  border-bottom: 2px solid transparent;
  color: var(--text-soft);
  font-weight: 600;
  text-decoration: none;
  transition:
    color 0.15s,
    border-color 0.15s;
}

.page-tabs a:hover {
  color: var(--heading);
}

.page-tabs a.active {
  color: var(--heading);
  border-color: var(--accent-text);
}

.page-tabs a.active svg {
  color: var(--accent-text);
}

.page-tabs span {
  font-size: 12px;
  color: var(--muted);
}

.notes-search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  margin: 0 0 6px auto;
  padding: 0 10px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--well);
  color: var(--muted);
}

.notes-search:focus-within {
  border-color: var(--accent-text);
  box-shadow: var(--focus);
}

.notes-search input {
  width: 180px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--heading);
  font-size: 13px;
}

.notes-search input::-webkit-search-cancel-button {
  display: none;
}

.clear {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: var(--hover);
  color: var(--text-soft);
}

.empty {
  padding: 56px 20px;
  text-align: center;
}

.empty-icon {
  display: inline-grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--accent-soft);
  color: var(--accent-text);
}

.empty h3 {
  margin: 14px 0 4px;
  font-size: 17px;
}

.empty p {
  margin: 0;
  color: var(--muted);
}

.empty-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 18px;
}

.foot {
  display: flex;
  justify-content: center;
  gap: 22px;
  padding-top: 4px;
  font-size: 12px;
  color: var(--muted);
}

.foot kbd {
  margin-right: 4px;
}

@media (hover: none) {
  .title-actions {
    opacity: 1;
  }
}

@media (max-width: 860px) {
  main {
    margin-left: 0;
  }

  .menu {
    display: grid;
  }

  .topbar {
    padding: 0 20px;
  }

  .content {
    padding: 28px 28px 32px;
  }
}

@media (max-width: 760px) {
  .content {
    padding: 24px 16px 96px;
    gap: 22px;
  }

  .topbar {
    padding: 0 16px;
    height: 58px;
  }

  .hint,
  .foot {
    display: none;
  }

  .title-actions {
    opacity: 1;
  }

  .notes-search {
    flex: 1;
    min-width: 0;
  }

  .notes-search input {
    width: 100%;
  }

  /* On phones the add button floats above the content. */
  .actions .btn-primary {
    display: none;
  }

  .fab {
    display: grid;
    position: fixed;
    right: 16px;
    bottom: calc(20px + env(safe-area-inset-bottom));
    z-index: 15;
    width: 56px;
    height: 56px;
    padding: 0;
    border-radius: 18px;
    box-shadow: var(--pop-shadow);
  }
}
</style>
