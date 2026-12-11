<script setup>
import { ref } from 'vue'
import { ListChecks, Plus } from 'lucide-vue-next'
import { STATUSES, hueFor, initials, statusKey } from '../lib/tasks.js'
import DueChip from './DueChip.vue'
import PriorityBadge from './PriorityBadge.vue'

const props = defineProps({ tasks: { type: Array, required: true }, showProject: { type: Boolean, default: true } })
const emit = defineEmits(['open', 'status', 'add'])

const dragging = ref(null)
const over = ref(null)

const column = (status) => props.tasks.filter((t) => t.status === status)
const progress = (t) => t.steps.filter((s) => s.done).length

function start(event, t) {
  dragging.value = t
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', String(t.id))
}

function end() {
  dragging.value = null
  over.value = null
}

function drop(status) {
  const t = dragging.value
  end()
  if (t && t.status !== status) emit('status', t, status)
}
</script>

<template>
  <div class="board">
    <section
      v-for="s in STATUSES"
      :key="s"
      class="column"
      :class="['st-' + statusKey(s), { over: over === s && dragging?.status !== s }]"
      :aria-label="s"
      @dragover.prevent="over = s"
      @dragleave.self="over === s && (over = null)"
      @drop.prevent="drop(s)"
    >
      <header>
        <i aria-hidden="true"></i>
        <h3>{{ s }}</h3>
        <span class="num">{{ column(s).length }}</span>
        <button type="button" class="icon-btn add" :aria-label="`New task in ${s}`" @click="emit('add', s)"><Plus :size="16" /></button>
      </header>
      <TransitionGroup tag="div" name="card" class="cards">
        <article
          v-for="t in column(s)"
          :key="t.id"
          class="item"
          :class="{ lifted: dragging?.id === t.id }"
          draggable="true"
          tabindex="0"
          :aria-label="t.title"
          @dragstart="start($event, t)"
          @dragend="end"
          @click="emit('open', t)"
          @keydown.enter.prevent="emit('open', t)"
        >
          <div class="top">
            <span v-if="t.tag" class="tag">{{ t.tag }}</span>
            <PriorityBadge :priority="t.priority" compact />
          </div>
          <p class="title">{{ t.title }}</p>
          <div v-if="t.steps.length" class="steps">
            <ListChecks :size="13" />
            <span class="bar"><i :style="{ width: (progress(t) / t.steps.length) * 100 + '%' }"></i></span>
            <span class="num">{{ progress(t) }}/{{ t.steps.length }}</span>
          </div>
          <footer>
            <span v-if="showProject" class="who">
              <span class="avatar" :class="'hue-' + hueFor(t.place.project?.name ?? '')">{{ initials(t.place.project?.name ?? '') }}</span>
              <span>{{ t.place.agency?.single ? t.place.agency.name : t.place.project?.name }}</span>
            </span>
            <span v-else></span>
            <DueChip v-if="t.date" :date="t.date" :priority="t.priority" :done="t.status === 'Done'" compact />
          </footer>
        </article>
      </TransitionGroup>
      <p v-if="!column(s).length" class="empty">{{ dragging ? 'Drop here' : 'Nothing here' }}</p>
    </section>
  </div>
</template>

<style scoped>
.board {
  display: grid;
  grid-template-columns: repeat(4, minmax(240px, 1fr));
  gap: 14px;
  align-items: start;
}

.column {
  display: flex;
  flex-direction: column;
  min-height: 240px;
  padding: 12px;
  border: 1px dashed transparent;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--surface) 55%, transparent);
  transition:
    border-color 0.15s,
    background 0.15s;
}

.column.over {
  border-color: var(--st);
  background: var(--st-bg);
}

header {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 2px 2px 12px 6px;
}

header i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--st);
}

h3 {
  font-size: 14px;
}

header .num {
  font-size: 12px;
  color: var(--muted);
}

.add {
  width: 28px;
  height: 28px;
  margin-left: auto;
}

.cards {
  display: grid;
  gap: 8px;
}

.item {
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--card-shadow);
  cursor: grab;
  transition:
    border-color 0.15s,
    transform 0.2s var(--ease),
    opacity 0.15s;
}

.item:hover {
  border-color: var(--line-strong);
  transform: translateY(-1px);
}

.item:active {
  cursor: grabbing;
}

.item.lifted {
  opacity: 0.4;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 20px;
}

.tag {
  padding: 1px 7px;
  border-radius: 5px;
  border: 1px solid var(--line-strong);
  color: var(--text-soft);
  font-size: 11px;
  font-weight: 500;
}

.title {
  margin: 8px 0 0;
  color: var(--heading);
  font-weight: 600;
  line-height: 1.4;
}

.st-done .title {
  color: var(--muted);
  text-decoration: line-through;
  text-decoration-color: var(--line-strong);
}

.steps {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--muted);
}

.bar {
  flex: 1;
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

footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
}

.who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--text-soft);
}

.who > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.who .avatar {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  font-size: 10px;
}

.empty {
  margin: 0;
  padding: 26px 10px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius);
  text-align: center;
  font-size: 13px;
  color: var(--muted);
}

.card-move,
.card-enter-active {
  transition:
    transform 0.3s var(--ease),
    opacity 0.25s;
}

.card-enter-from {
  opacity: 0;
  transform: scale(0.96);
}

@media (max-width: 1080px) {
  .board {
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    margin: 0 -28px;
    padding: 0 28px 8px;
    scroll-padding: 0 28px;
  }

  .column {
    flex: 0 0 min(300px, 82vw);
    scroll-snap-align: start;
  }
}

@media (max-width: 760px) {
  .board {
    margin: 0 -16px;
    padding: 0 16px 8px;
    scroll-padding: 0 16px;
  }
}
</style>
