<script setup>
// The projects (or clients) of one agency as cards, with what is open, late and next.
import { computed, nextTick, ref } from 'vue'
import { CircleAlert, NotebookPen, Plus } from 'lucide-vue-next'
import { dueInfo, hueFor, initials } from '../lib/tasks.js'
import { linkTo } from '../composables/useRoute.js'
import { useToday } from '../composables/useToday.js'

const props = defineProps({
  agency: { type: Object, required: true },
  projects: { type: Array, required: true },
  tasks: { type: Array, required: true },
  notes: { type: Array, required: true },
})
const emit = defineEmits(['add'])
const today = useToday()

const cards = computed(() =>
  props.projects
    .map((p) => {
      const list = props.tasks.filter((t) => t.projectId === p.id)
      const open = list.filter((t) => t.status !== 'Done')
      const next = open.filter((t) => t.date).sort((a, b) => a.date.localeCompare(b.date))[0]
      return {
        project: p,
        total: list.length,
        open: open.length,
        done: list.length - open.length,
        overdue: open.filter((t) => t.date && t.date < today.value).length,
        notes: props.notes.filter((n) => n.projectId === p.id).length,
        next,
        nextDue: next ? dueInfo(next.date, today.value) : null,
      }
    })
    // Busy and late work first, quiet projects after.
    .sort((a, b) => b.overdue - a.overdue || b.open - a.open || a.project.name.localeCompare(b.project.name)),
)

const adding = ref(false)
const name = ref('')
const input = ref(null)

async function startAdding() {
  adding.value = true
  await nextTick()
  input.value?.focus()
}

function confirm() {
  if (name.value.trim()) emit('add', name.value.trim())
  name.value = ''
  adding.value = false
}
</script>

<template>
  <div class="grid">
    <a v-for="c in cards" :key="c.project.id" :href="linkTo.project(c.project.id)" class="proj card">
      <div class="top">
        <span class="avatar" :class="'hue-' + hueFor(c.project.name)">{{ initials(c.project.name) }}</span>
        <strong>{{ c.project.name }}</strong>
        <span v-if="c.overdue" class="late" :title="`${c.overdue} overdue`"><CircleAlert :size="13" /> {{ c.overdue }}</span>
      </div>
      <div class="numbers">
        <span><b class="num">{{ c.open }}</b> open</span>
        <span v-if="c.notes"><NotebookPen :size="13" /> <b class="num">{{ c.notes }}</b></span>
      </div>
      <div class="bar" :title="`${c.done} of ${c.total} done`"><i :style="{ width: c.total ? (c.done / c.total) * 100 + '%' : 0 }"></i></div>
      <p class="next">
        <template v-if="c.next">
          Next: <span>{{ c.next.title }}</span> <em :class="c.nextDue.tone">{{ c.nextDue.label }}</em>
        </template>
        <template v-else-if="c.open">No due dates set</template>
        <template v-else>Nothing open</template>
      </p>
    </a>

    <form v-if="adding" class="proj card new-form" @submit.prevent="confirm">
      <label :for="'new-' + agency.id">New {{ agency.unit }}</label>
      <input :id="'new-' + agency.id" ref="input" v-model="name" class="input" :placeholder="agency.unit === 'client' ? 'Client name' : 'Project name'" @keydown.esc="adding = false" />
      <div class="new-actions">
        <button type="button" class="btn btn-ghost" @click="adding = false">Cancel</button>
        <button type="submit" class="btn btn-primary">Create</button>
      </div>
    </form>
    <button v-else type="button" class="proj new" @click="startAdding">
      <Plus :size="20" />
      <span>New {{ agency.unit }}</span>
    </button>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 14px;
}

.proj {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px;
  border-radius: var(--radius);
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.15s,
    transform 0.2s var(--ease);
}

a.proj:hover {
  border-color: var(--line-strong);
  transform: translateY(-2px);
}

.top {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.top strong {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 700 15px var(--display);
  color: var(--heading);
}

.late {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12px;
  font-weight: 600;
}

.numbers {
  display: flex;
  gap: 14px;
  font-size: 13px;
  color: var(--muted);
}

.numbers span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.numbers b {
  color: var(--heading);
  font-size: 15px;
}

.bar {
  height: 4px;
  border-radius: 4px;
  background: var(--line-strong);
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  background: var(--st-done);
}

.next {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  min-width: 0;
  font-size: 12px;
  color: var(--muted);
}

.next span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-soft);
}

.next em {
  flex: none;
  margin-left: auto;
  font-style: normal;
}

.next em.overdue {
  color: var(--danger);
}

.next em.today {
  color: var(--warn);
}

.new {
  align-items: center;
  justify-content: center;
  min-height: 140px;
  border: 1px dashed var(--line-strong);
  background: transparent;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}

.new:hover {
  border-color: var(--accent-text);
  color: var(--accent-text);
  background: var(--accent-soft);
}

.new-form label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-soft);
}

.new-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.new-actions .btn {
  height: 34px;
}
</style>
