<script setup>
import { computed, nextTick, ref } from 'vue'
import { ChevronRight, Download, HardDrive, House, Plus, TriangleAlert, Upload, X } from 'lucide-vue-next'
import { hueFor, initials } from '../lib/tasks.js'
import { go, linkTo, useRoute } from '../composables/useRoute.js'
import { useBridge } from '../composables/useBridge.js'
import { useWorkspace } from '../composables/useWorkspace.js'
import { read, write } from '../lib/storage.js'

defineProps({ open: Boolean })
const emit = defineEmits(['close', 'export', 'import'])

const { agencies, tasks, projectsOf, projectById, mainProjectId, addProject, saveFailed } = useWorkspace()
const { connected } = useBridge()
const route = useRoute()
const fileInput = ref(null)

const openCounts = computed(() => {
  const counts = {}
  for (const t of tasks.value) if (t.status !== 'Done') counts[t.projectId] = (counts[t.projectId] ?? 0) + 1
  return counts
})
const totalOpen = computed(() => Object.values(openCounts.value).reduce((a, b) => a + b, 0))
const agencyOpen = (a) => projectsOf(a.id).reduce((sum, p) => sum + (openCounts.value[p.id] ?? 0), 0)

// The agency the current page belongs to, so its row reads as active too.
const currentAgency = computed(() => {
  if (route.value.name === 'agency') return route.value.id
  if (route.value.name === 'project') return projectById.value.get(route.value.id)?.agencyId
  return null
})

// Collapsed agencies are remembered per browser.
const collapsed = ref(read('kairo-collapsed', {}))
function toggle(id) {
  collapsed.value = { ...collapsed.value, [id]: !collapsed.value[id] }
  write('kairo-collapsed', collapsed.value)
}

const adding = ref(null)
const newName = ref('')
const addInput = ref(null)

async function startAdding(agency) {
  adding.value = agency.id
  newName.value = ''
  if (collapsed.value[agency.id]) toggle(agency.id)
  await nextTick()
  addInput.value?.[0]?.focus()
}

function confirmAdd(agency) {
  if (newName.value.trim()) {
    const project = addProject(agency.id, newName.value)
    go(linkTo.project(project.id))
    emit('close')
  }
  adding.value = null
}

function pick(event) {
  const file = event.target.files?.[0]
  if (file) emit('import', file)
  event.target.value = ''
}
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="scrim" @click="emit('close')"></div>
  </Transition>
  <aside class="sidebar" :class="{ open }" aria-label="Workspace">
    <div class="brand">
      <div class="mark" aria-hidden="true"><span></span><span></span><span></span></div>
      <strong>kairo</strong>
      <button type="button" class="icon-btn close" aria-label="Close menu" @click="emit('close')"><X :size="18" /></button>
    </div>

    <nav class="nav" @click="(e) => e.target.closest('a') && emit('close')">
      <a :href="linkTo.home()" class="item" :class="{ selected: route.name === 'home' }" :aria-current="route.name === 'home' ? 'page' : undefined">
        <House :size="17" />
        <span class="name">Home</span>
        <em v-if="totalOpen" class="num">{{ totalOpen }}</em>
      </a>

      <div class="label">Agencies</div>

      <div v-for="a in agencies" :key="a.id" class="agency" :class="{ current: currentAgency === a.id }">
        <div class="agency-row">
          <a
            :href="a.single ? linkTo.project(mainProjectId(a)) : linkTo.agency(a.id)"
            class="item"
            :class="{ selected: a.single ? route.id === mainProjectId(a) : route.name === 'agency' && route.id === a.id }"
          >
            <span class="tile" :class="'hue-' + hueFor(a.name)">{{ initials(a.name) }}</span>
            <span class="name">{{ a.name }}</span>
            <em v-if="agencyOpen(a)" class="num">{{ agencyOpen(a) }}</em>
          </a>
          <button
            v-if="!a.single"
            type="button"
            class="icon-btn chevron"
            :class="{ shut: collapsed[a.id] }"
            :aria-expanded="!collapsed[a.id]"
            :aria-label="`${collapsed[a.id] ? 'Show' : 'Hide'} ${a.name} ${a.unit}s`"
            @click="toggle(a.id)"
          >
            <ChevronRight :size="15" />
          </button>
        </div>

        <div v-if="!a.single && !collapsed[a.id]" class="children">
          <a
            v-for="p in projectsOf(a.id)"
            :key="p.id"
            :href="linkTo.project(p.id)"
            class="item child"
            :class="{ selected: route.name === 'project' && route.id === p.id }"
            :aria-current="route.id === p.id ? 'page' : undefined"
          >
            <span class="name">{{ p.name }}</span>
            <em v-if="openCounts[p.id]" class="num">{{ openCounts[p.id] }}</em>
          </a>
          <form v-if="adding === a.id" class="add-form" @submit.prevent="confirmAdd(a)">
            <input
              ref="addInput"
              v-model="newName"
              :placeholder="a.unit === 'client' ? 'Client name' : 'Project name'"
              :aria-label="`New ${a.unit} in ${a.name}`"
              @keydown.esc="adding = null"
              @blur="confirmAdd(a)"
            />
          </form>
          <button v-else type="button" class="item child add" @click="startAdding(a)">
            <Plus :size="14" />
            <span>New {{ a.unit }}</span>
          </button>
        </div>
      </div>
    </nav>

    <div class="data">
      <div class="data-head">
        <HardDrive :size="15" />
        <span>Saved in this browser</span>
      </div>
      <p v-if="saveFailed" class="warn"><TriangleAlert :size="14" /> This browser isn’t saving changes. Export a backup before you close the tab.</p>
      <p v-else>Export a backup to move your work or keep it safe.</p>
      <p v-if="connected" class="bridge"><i></i> Import inbox connected</p>
      <div class="data-actions">
        <button type="button" class="btn" @click="emit('export')"><Download :size="15" /> Export</button>
        <button type="button" class="btn" @click="fileInput.click()"><Upload :size="15" /> Restore</button>
      </div>
      <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="pick" />
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  width: var(--sidebar);
  display: flex;
  flex-direction: column;
  padding: 22px 14px 16px;
  background: var(--raised);
  border-right: 1px solid var(--line);
  overflow-y: auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 4px 10px 24px;
}

.brand strong {
  font: 800 24px/1 var(--display);
  letter-spacing: -0.06em;
  color: var(--heading);
}

.mark {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  transform: rotate(-5deg);
}

.mark span {
  width: 3px;
  height: 12px;
  border-radius: 4px;
  background: var(--accent-ink);
  transform: rotate(24deg);
}

.mark span:nth-child(2) {
  height: 18px;
}

.close {
  display: none;
  margin-left: auto;
}

.nav {
  display: grid;
  gap: 2px;
}

.item {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  min-height: 38px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-soft);
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  transition:
    background 0.15s,
    color 0.15s;
}

.item:hover {
  background: var(--hover);
  color: var(--heading);
}

.item.selected {
  background: var(--accent-soft);
  color: var(--heading);
  font-weight: 600;
}

.item > svg {
  color: var(--muted);
}

.item.selected > svg {
  color: var(--accent-text);
}

.item em {
  margin-left: auto;
  font-style: normal;
  font-size: 12px;
  color: var(--muted);
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label {
  padding: 0 10px;
  margin: 22px 0 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

.agency + .agency {
  margin-top: 4px;
}

.agency-row {
  position: relative;
  display: flex;
  align-items: center;
}

.agency-row .item {
  padding-right: 34px;
}

.agency.current > .agency-row .item:not(.selected) {
  color: var(--heading);
}

.tile {
  display: grid;
  place-items: center;
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--hue) calc(var(--hue-alpha) * 100%), transparent);
  color: var(--hue);
  font: 800 9px/1 var(--display);
}

.chevron {
  position: absolute;
  right: 2px;
  width: 28px;
  height: 28px;
}

.chevron svg {
  transform: rotate(90deg);
  transition: transform 0.2s var(--ease);
}

.chevron.shut svg {
  transform: none;
}

.children {
  display: grid;
  gap: 1px;
  margin: 2px 0 4px 21px;
  padding-left: 12px;
  border-left: 1px solid var(--line);
}

.child {
  min-height: 32px;
  font-size: 13px;
}

.add {
  color: var(--muted);
  gap: 8px;
}

.add-form input {
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--accent-text);
  border-radius: var(--radius-sm);
  background: var(--well);
  color: var(--heading);
  font-size: 13px;
  outline: none;
  box-shadow: var(--focus);
}

.data {
  margin-top: auto;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}

.nav {
  margin-bottom: 24px;
}

.data-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--heading);
}

.data-head svg {
  color: var(--accent-text);
}

.data p {
  margin: 6px 0 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
}

.data .warn {
  color: var(--danger);
}

.warn svg {
  vertical-align: -2px;
}

.data .bridge {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: -6px;
  color: var(--st-done);
  font-weight: 500;
}

.bridge i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 25%, transparent);
}

.data-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.data-actions .btn {
  height: 34px;
  padding: 0 8px;
  font-size: 12px;
}

.scrim {
  display: none;
}

@media (max-width: 860px) {
  .sidebar {
    transform: translateX(-100%);
    transition: transform 0.28s var(--ease);
    box-shadow: var(--pop-shadow);
  }

  .sidebar.open {
    transform: none;
  }

  .close {
    display: grid;
  }

  .scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 19;
    background: var(--scrim);
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
