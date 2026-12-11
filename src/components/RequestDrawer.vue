<script setup>
// Side panel for creating and editing a request. Works on a copy, so Cancel really cancels.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, Plus, Trash2, X } from 'lucide-vue-next'
import { PRIORITIES, STATUSES, addDays, blankTask, daysBetween, localDate, newId, statusKey, validateTask } from '../lib/tasks.js'
import { useWorkspace } from '../composables/useWorkspace.js'
import { useToday } from '../composables/useToday.js'

const props = defineProps({
  task: { type: Object, default: null },
  defaults: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['close', 'save', 'delete'])

const { tags, agencies, projectsOf } = useWorkspace()
const today = useToday()

// Plain JSON copy: the store's records are reactive proxies, which structuredClone can't copy.
const form = ref(JSON.parse(JSON.stringify(props.task ?? { ...blankTask(), activityDate: today.value, ...props.defaults })))
const original = JSON.stringify(form.value)
const dirty = computed(() => JSON.stringify(form.value) !== original)

const tried = ref(false)
const errors = computed(() => (tried.value ? validateTask(form.value) : {}))

const panel = ref(null)
const titleInput = ref(null)
const newStep = ref('')
const done = computed(() => form.value.steps.filter((s) => s.done).length)

const deadlineDays = computed(() => form.value.date ? daysBetween(today.value, form.value.date) : null)
const totalDays = computed(() => form.value.date ? daysBetween(localDate(new Date(props.task?.createdAt ?? Date.now())), form.value.date) : null)

const quickDates = computed(() => [
  { label: 'Today', value: today.value },
  { label: 'Tomorrow', value: addDays(today.value, 1) },
  { label: 'Next week', value: addDays(today.value, 7) },
])

const created = computed(() =>
  props.task?.createdAt ? new Date(props.task.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '',
)

// Grows the title with its text, for browsers without `field-sizing`.
function grow(el) {
  el.style.height = 'auto'
  el.style.height = el.scrollHeight + 'px'
}

function addStep() {
  const text = newStep.value.trim()
  if (!text) return
  form.value.steps.push({ id: newId(), text, done: false })
  newStep.value = ''
}

function save() {
  tried.value = true
  if (Object.keys(validateTask(form.value)).length) {
    nextTick(() => panel.value?.querySelector('[aria-invalid="true"]')?.focus())
    return
  }
  const data = { ...form.value }
  for (const key of ['title', 'tag']) data[key] = data[key].trim()
  emit('save', data)
}

function close() {
  if (dirty.value && !confirm('Discard your changes to this task?')) return
  emit('close')
}

function onKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    close()
  } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault()
    save()
  } else if (e.key === 'Tab') {
    // Keep focus inside the panel while it is open.
    const items = [...panel.value.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled)
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
}

let returnFocus
onMounted(() => {
  returnFocus = document.activeElement
  document.body.style.overflow = 'hidden'
  if (titleInput.value) grow(titleInput.value)
  if (!props.task) titleInput.value?.focus()
  else panel.value?.focus()
})
onBeforeUnmount(() => {
  document.body.style.overflow = ''
  returnFocus?.focus?.()
})

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
</script>

<template>
  <div class="layer" @keydown="onKey">
    <div class="scrim" @click="close"></div>
    <form
      ref="panel"
      class="panel"
      role="dialog"
      aria-modal="true"
      :aria-label="task ? 'Edit task' : 'New task'"
      tabindex="-1"
      novalidate
      @submit.prevent="save"
    >
      <header>
        <div>
          <div class="eyebrow">{{ task ? 'Task' : 'New task' }}</div>
          <small v-if="created">Added {{ created }}</small>
        </div>
        <button type="button" class="icon-btn" aria-label="Close" @click="close"><X :size="19" /></button>
      </header>

      <div class="body">
        <label class="title-field">
          <span class="sr-only">Title</span>
          <textarea
            ref="titleInput"
            v-model="form.title"
            rows="1"
            placeholder="What needs to be done?"
            :aria-invalid="!!errors.title"
            @input="grow($event.target)"
            @keydown.enter.exact.prevent
          ></textarea>
          <span v-if="errors.title" class="error">{{ errors.title }}</span>
        </label>

        <div class="field">
          <span class="label">Status</span>
          <div class="choices" role="radiogroup" aria-label="Status">
            <button
              v-for="s in STATUSES"
              :key="s"
              type="button"
              role="radio"
              :aria-checked="form.status === s"
              :class="['st-' + statusKey(s), { on: form.status === s }]"
              @click="form.status = s"
            >
              <i aria-hidden="true"></i>{{ s }}
            </button>
          </div>
        </div>

        <div class="field">
          <span class="label">Priority</span>
          <div class="choices prio" role="radiogroup" aria-label="Priority">
            <button
              v-for="p in PRIORITIES"
              :key="p"
              type="button"
              role="radio"
              :aria-checked="form.priority === p"
              :class="[p.toLowerCase().replaceAll(' ', '-'), { on: form.priority === p }]"
              @click="form.priority = p"
            >
              {{ p }}
            </button>
          </div>
        </div>

        <div class="grid">
          <label class="field wide">
            <span class="label">Where</span>
            <select v-model="form.projectId" class="input" :aria-invalid="!!errors.projectId">
              <option value="" disabled>Pick a project or client</option>
              <optgroup v-for="a in agencies" :key="a.id" :label="a.name">
                <option v-for="p in projectsOf(a.id)" :key="p.id" :value="p.id">{{ a.single ? a.name : p.name }}</option>
                <option v-if="!projectsOf(a.id).length" disabled>No {{ a.unit }}s yet, add one in the sidebar</option>
              </optgroup>
            </select>
            <span v-if="errors.projectId" class="error">{{ errors.projectId }}</span>
          </label>
          <div class="field">
            <label class="label" for="kairo-due">Deadline</label>
            <input id="kairo-due" v-model="form.date" class="input" type="date" />
            <p v-if="form.date" class="deadline-info">{{ deadlineDays < 0 ? `${-deadlineDays} days overdue` : deadlineDays === 0 ? "Due today" : `${deadlineDays} days remaining` }} · {{ totalDays }} days from creation to deadline</p>
            <div class="quick">
              <button v-for="q in quickDates" :key="q.label" type="button" :class="{ on: form.date === q.value }" @click="form.date = q.value">{{ q.label }}</button>
              <button v-if="form.date" type="button" @click="form.date = ''">Clear</button>
            </div>
          </div>
          <label class="field">
            <span class="label">Activity date</span>
            <input v-model="form.activityDate" class="input" type="date" />
            <small class="date-help">Starts on creation; updates when status changes.</small>
          </label>
          <label class="field">
            <span class="label">Type</span>
            <input v-model="form.tag" class="input" list="kairo-tags" placeholder="e.g. Feedback" />
          </label>
        </div>

        <label class="field">
          <span class="label">Notes</span>
          <textarea v-model="form.description" class="input" rows="4" placeholder="Context, feedback, links, anything worth remembering"></textarea>
        </label>

        <div class="field checklist">
          <div class="check-head">
            <span class="label">Checklist</span>
            <span v-if="form.steps.length" class="num count">{{ done }} of {{ form.steps.length }}</span>
          </div>
          <div v-if="form.steps.length" class="progress"><i :style="{ width: (done / form.steps.length) * 100 + '%' }"></i></div>
          <TransitionGroup tag="ul" name="step">
            <li v-for="(step, index) in form.steps" :key="step.id" :class="{ finished: step.done }">
              <button type="button" class="box" :class="{ on: step.done }" role="checkbox" :aria-checked="step.done" :aria-label="step.text" @click="step.done = !step.done">
                <Check :size="12" :stroke-width="3" />
              </button>
              <input v-model="step.text" class="step-text" :aria-label="`Step ${index + 1}`" />
              <button type="button" class="icon-btn remove" :aria-label="`Remove ${step.text}`" @click="form.steps.splice(index, 1)"><X :size="15" /></button>
            </li>
          </TransitionGroup>
          <div class="add-step">
            <Plus :size="16" aria-hidden="true" />
            <input v-model="newStep" placeholder="Add a step and press Enter" aria-label="New step" @keydown.enter.prevent="addStep" />
          </div>
        </div>
      </div>

      <footer>
        <button v-if="task" type="button" class="btn btn-ghost btn-danger" @click="emit('delete')"><Trash2 :size="16" /> Delete</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost" @click="close">Cancel</button>
        <button type="submit" class="btn btn-primary">
          {{ task ? 'Save changes' : 'Add task' }}
          <kbd class="hint">{{ isMac ? '⌘' : 'Ctrl' }} ↵</kbd>
        </button>
      </footer>

      <datalist id="kairo-tags"><option v-for="t in tags" :key="t" :value="t" /></datalist>
    </form>
  </div>
</template>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.3s var(--ease);
}

.drawer-enter-active .panel,
.drawer-leave-active .panel {
  transition: transform 0.35s var(--ease);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .panel,
.drawer-leave-to .panel {
  transform: translateX(40px);
}

.layer {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  justify-content: flex-end;
}

.scrim {
  position: absolute;
  inset: 0;
  background: var(--scrim);
  backdrop-filter: blur(2px);
}

.panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(560px, 100%);
  height: 100%;
  background: var(--raised);
  border-left: 1px solid var(--line);
  box-shadow: var(--pop-shadow);
  outline: none;
}

header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px 20px 0 28px;
}

header small {
  display: block;
  margin-top: 3px;
  font-size: 12px;
  color: var(--muted);
}

.body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 28px 28px;
  display: grid;
  align-content: start;
  gap: 20px;
}

.title-field textarea {
  width: 100%;
  border: 0;
  padding: 0;
  resize: none;
  overflow: hidden;
  background: transparent;
  color: var(--heading);
  font: 700 24px/1.3 var(--display);
  letter-spacing: -0.02em;
  outline: none;
  field-sizing: content;
}

.title-field textarea::placeholder {
  color: var(--muted);
  opacity: 0.6;
}

.field {
  display: grid;
  gap: 8px;
  align-content: start;
}

.label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-soft);
}

.error {
  font-size: 12px;
  color: var(--danger);
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.choices button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--text-soft);
  font-size: 13px;
  font-weight: 500;
  transition:
    background 0.15s,
    border-color 0.15s,
    color 0.15s;
}

.choices button:hover {
  color: var(--heading);
}

.choices i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--st);
}

.choices button.on {
  border-color: transparent;
  background: var(--st-bg, var(--accent-soft));
  color: var(--st, var(--heading));
  font-weight: 600;
}

.prio .extra-high.on,
.prio .high.on {
  background: var(--danger-soft);
  color: var(--danger);
}

.prio .medium.on {
  background: var(--warn-soft);
  color: var(--warn);
}

.prio .low.on {
  background: var(--hover);
  color: var(--heading);
  border-color: var(--line-strong);
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 14px;
}

.wide {
  grid-column: 1 / -1;
}

.deadline-info, .date-help { margin: 0; color: var(--text-soft); font-size: 12px; line-height: 1.4; }

.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.quick button {
  height: 26px;
  padding: 0 9px;
  border: 0;
  border-radius: 6px;
  background: var(--hover);
  color: var(--text-soft);
  font-size: 12px;
}

.quick button:hover,
.quick button.on {
  background: var(--accent-soft);
  color: var(--accent-text);
}

.checklist {
  padding-top: 20px;
  border-top: 1px solid var(--line);
}

.check-head {
  display: flex;
  justify-content: space-between;
}

.count {
  font-size: 12px;
  color: var(--muted);
}

.progress {
  height: 5px;
  border-radius: 5px;
  background: var(--line-strong);
  overflow: hidden;
}

.progress i {
  display: block;
  height: 100%;
  background: var(--st-done);
  transition: width 0.35s var(--ease);
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;
}

li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 0 2px 2px;
  border-radius: var(--radius-sm);
}

li:hover {
  background: var(--hover);
}

.box {
  flex: none;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1.5px solid var(--line-strong);
  border-radius: 6px;
  background: transparent;
  color: transparent;
  transition: all 0.15s;
}

.box.on {
  background: var(--st-done);
  border-color: var(--st-done);
  color: var(--raised);
}

.step-text {
  flex: 1;
  min-width: 0;
  height: 34px;
  border: 0;
  background: transparent;
  color: var(--text);
  outline: none;
}

.finished .step-text {
  color: var(--muted);
  text-decoration: line-through;
}

.remove {
  width: 30px;
  height: 30px;
  opacity: 0;
}

li:hover .remove,
.remove:focus-visible {
  opacity: 1;
}

.add-step {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 38px;
  padding: 0 4px;
  color: var(--muted);
}

.add-step input {
  flex: 1;
  border: 0;
  background: transparent;
  outline: none;
  color: var(--heading);
}

.add-step input::placeholder {
  color: var(--muted);
}

.step-enter-active,
.step-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s var(--ease);
}

.step-enter-from,
.step-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

footer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 20px;
  border-top: 1px solid var(--line);
  background: var(--raised);
}

.spacer {
  flex: 1;
}

@media (hover: none) {
  .remove {
    opacity: 1;
  }

  .hint {
    display: none;
  }
}

@media (max-width: 640px) {
  .panel {
    width: 100%;
    border-left: 0;
  }

  header {
    padding: 16px 12px 0 20px;
  }

  .body {
    padding: 10px 20px 24px;
  }

  .grid {
    grid-template-columns: 1fr;
  }

  footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  }

  .hint {
    display: none;
  }
}
</style>
