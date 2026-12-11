<script setup>
// Side panel for reading and editing one note. Works on a copy, so Cancel really cancels.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Pin, Trash2, X } from 'lucide-vue-next'

const props = defineProps({ note: { type: Object, required: true }, place: { type: String, default: '' } })
const emit = defineEmits(['close', 'save', 'delete'])

const form = ref({ title: props.note.title, body: props.note.body, pinned: props.note.pinned })
const original = JSON.stringify(form.value)
const dirty = computed(() => JSON.stringify(form.value) !== original)
const panel = ref(null)
const bodyInput = ref(null)

const edited = new Date(props.note.updatedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function save() {
  if (!form.value.title.trim() && !form.value.body.trim()) return emit('delete')
  emit('save', { ...form.value, title: form.value.title.trim() })
}

function close() {
  if (dirty.value && !confirm('Discard your changes to this note?')) return
  emit('close')
}

function onKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    close()
  } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault()
    save()
  }
}

let returnFocus
onMounted(() => {
  returnFocus = document.activeElement
  document.body.style.overflow = 'hidden'
  bodyInput.value?.focus()
})
onBeforeUnmount(() => {
  document.body.style.overflow = ''
  returnFocus?.focus?.()
})
</script>

<template>
  <div class="layer" @keydown="onKey">
    <div class="scrim" @click="close"></div>
    <form ref="panel" class="panel" role="dialog" aria-modal="true" aria-label="Note" tabindex="-1" @submit.prevent="save">
      <header>
        <div>
          <div class="eyebrow">{{ place || 'Note' }}</div>
          <small>Edited {{ edited }}</small>
        </div>
        <button type="button" class="icon-btn" :class="{ on: form.pinned }" :aria-pressed="form.pinned" aria-label="Pin note" @click="form.pinned = !form.pinned">
          <Pin :size="17" />
        </button>
        <button type="button" class="icon-btn" aria-label="Close" @click="close"><X :size="19" /></button>
      </header>
      <div class="body">
        <input v-model="form.title" class="title" placeholder="Title" aria-label="Title" />
        <textarea ref="bodyInput" v-model="form.body" placeholder="Write anything…" aria-label="Note"></textarea>
      </div>
      <footer>
        <button type="button" class="btn btn-ghost btn-danger" @click="emit('delete')"><Trash2 :size="16" /> Delete</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost" @click="close">Cancel</button>
        <button type="submit" class="btn btn-primary">Save note</button>
      </footer>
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
  width: min(640px, 100%);
  height: 100%;
  background: var(--raised);
  border-left: 1px solid var(--line);
  box-shadow: var(--pop-shadow);
  outline: none;
}

header {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  padding: 20px 20px 0 28px;
}

header > div {
  flex: 1;
}

header small {
  display: block;
  margin-top: 3px;
  font-size: 12px;
  color: var(--muted);
}

header .on {
  color: var(--accent-text);
  background: var(--accent-soft);
}

.body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 28px 20px;
  min-height: 0;
}

.body input,
.body textarea {
  width: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  outline: none;
}

.title {
  color: var(--heading);
  font: 700 24px/1.3 var(--display);
  letter-spacing: -0.02em;
}

textarea {
  flex: 1;
  resize: none;
  color: var(--text);
  font-size: 15px;
  line-height: 1.65;
}

.body ::placeholder {
  color: var(--muted);
  opacity: 0.7;
}

footer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 20px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
}

.spacer {
  flex: 1;
}

@media (max-width: 640px) {
  .panel {
    border-left: 0;
  }

  header {
    padding: 16px 12px 0 20px;
  }

  .body {
    padding: 12px 20px;
  }
}
</style>
