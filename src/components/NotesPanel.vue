<script setup>
// Notes for one project: a quick composer on top, pinned notes first, newest after.
import { computed, ref } from 'vue'
import { NotebookPen, Pin, SearchX } from 'lucide-vue-next'
import { matchesQuery } from '../lib/tasks.js'

const props = defineProps({ notes: { type: Array, required: true }, query: { type: String, default: '' } })
const emit = defineEmits(['add', 'open', 'pin'])

const title = ref('')
const body = ref('')
const expanded = ref(false)

const shown = computed(() =>
  props.notes
    .filter((n) => matchesQuery({ title: n.title, description: n.body, tag: '', steps: [] }, props.query))
    .sort((a, b) => b.pinned - a.pinned || b.updatedAt - a.updatedAt),
)

function add() {
  if (!title.value.trim() && !body.value.trim()) return
  emit('add', { title: title.value.trim(), body: body.value.trim() })
  title.value = ''
  body.value = ''
}

const when = (ts) => {
  const d = new Date(ts)
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
</script>

<template>
  <div class="notes">
    <form class="composer card" :class="{ expanded: expanded || title || body }" @submit.prevent="add" @focusin="expanded = true" @focusout="expanded = false">
      <input v-model="title" class="c-title" placeholder="Note title" aria-label="Note title" />
      <textarea
        v-model="body"
        class="c-body"
        rows="2"
        placeholder="Write a note… call notes, feedback, logins to ask for, ideas"
        aria-label="Note"
        @keydown.enter.meta.prevent="add"
        @keydown.enter.ctrl.prevent="add"
      ></textarea>
      <div class="c-actions">
        <span class="hint">⌘ ↵ to save</span>
        <button type="submit" class="btn btn-primary" :disabled="!title.trim() && !body.trim()">Add note</button>
      </div>
    </form>

    <TransitionGroup v-if="shown.length" tag="div" name="note" class="grid">
      <article v-for="n in shown" :key="n.id" class="note card" :class="{ pinned: n.pinned }" tabindex="0" @click="emit('open', n)" @keydown.enter="emit('open', n)">
        <header>
          <h3 v-if="n.title">{{ n.title }}</h3>
          <button
            type="button"
            class="icon-btn pin"
            :class="{ on: n.pinned }"
            :aria-label="n.pinned ? 'Unpin note' : 'Pin note'"
            :aria-pressed="n.pinned"
            @click.stop="emit('pin', n)"
          >
            <Pin :size="14" />
          </button>
        </header>
        <p v-if="n.body" class="body">{{ n.body }}</p>
        <footer>{{ when(n.updatedAt) }}</footer>
      </article>
    </TransitionGroup>

    <div v-else class="empty">
      <div class="empty-icon"><SearchX v-if="query.trim()" :size="22" /><NotebookPen v-else :size="22" /></div>
      <h3>{{ query.trim() ? `No notes match “${query.trim()}”` : 'No notes yet' }}</h3>
      <p>{{ query.trim() ? 'Try another word.' : 'Keep call notes, feedback and anything worth remembering here.' }}</p>
    </div>
  </div>
</template>

<style scoped>
.notes {
  display: grid;
  gap: 14px;
}

.composer {
  display: grid;
  gap: 2px;
  padding: 14px 16px;
  border-radius: var(--radius);
  transition: border-color 0.15s;
}

.composer:focus-within {
  border-color: var(--line-strong);
}

.composer input,
.composer textarea {
  width: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--heading);
  outline: none;
  resize: none;
}

.c-title {
  display: none;
  height: 30px;
  font: 700 15px var(--display);
}

.c-body {
  line-height: 1.55;
}

.composer input::placeholder,
.composer textarea::placeholder {
  color: var(--muted);
}

.c-actions {
  display: none;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
}

.expanded .c-title {
  display: block;
}

.expanded .c-body {
  min-height: 88px;
}

.expanded .c-actions {
  display: flex;
}

.hint {
  font-size: 12px;
  color: var(--muted);
}

.c-actions .btn {
  height: 34px;
}

.c-actions .btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.grid {
  columns: 3 260px;
  column-gap: 14px;
}

.note {
  break-inside: avoid;
  margin-bottom: 14px;
  padding: 14px 16px 12px;
  border-radius: var(--radius);
  cursor: pointer;
  transition:
    border-color 0.15s,
    transform 0.2s var(--ease);
}

.note:hover {
  border-color: var(--line-strong);
  transform: translateY(-1px);
}

.note.pinned {
  border-color: color-mix(in srgb, var(--accent-text) 35%, transparent);
}

.note header {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.note h3 {
  flex: 1;
  font-size: 15px;
  line-height: 1.35;
  padding-top: 4px;
}

.pin {
  width: 28px;
  height: 28px;
  margin: 0 -6px 0 auto;
  opacity: 0;
}

.note:hover .pin,
.pin:focus-visible,
.pin.on {
  opacity: 1;
}

.pin.on {
  color: var(--accent-text);
}

.body {
  margin: 6px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--text-soft);
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 10;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.note footer {
  margin-top: 10px;
  font-size: 12px;
  color: var(--muted);
}

.empty {
  padding: 48px 20px;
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

.note-enter-active {
  transition:
    opacity 0.25s,
    transform 0.3s var(--ease);
}

.note-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}

@media (hover: none) {
  .pin {
    opacity: 1;
  }
}
</style>
