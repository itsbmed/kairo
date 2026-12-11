<script setup>
import { Check, ListChecks } from 'lucide-vue-next'
import { hueFor, initials } from '../lib/tasks.js'
import DueChip from './DueChip.vue'
import PriorityBadge from './PriorityBadge.vue'
import StatusPicker from './StatusPicker.vue'

// Tasks arrive with `place` ({ project, agency, label }) attached. On a project page the project
// column is redundant, so `showProject` turns it off.
defineProps({ tasks: { type: Array, required: true }, showProject: { type: Boolean, default: true } })
const emit = defineEmits(['open', 'toggle', 'status'])

const progress = (t) => t.steps.filter((s) => s.done).length
</script>

<template>
  <div class="list card" :class="{ 'no-project': !showProject }">
    <div class="head" aria-hidden="true">
      <span>Task</span>
      <span v-if="showProject">Project</span>
      <span>Status</span>
      <span>Priority</span>
      <span>Due</span>
    </div>
    <TransitionGroup tag="ul" name="row">
      <li v-for="t in tasks" :key="t.id" class="row" :class="{ done: t.status === 'Done' }" @click="emit('open', t)">
        <div class="main">
          <button
            type="button"
            class="check"
            :class="{ checked: t.status === 'Done' }"
            :aria-label="t.status === 'Done' ? `Reopen ${t.title}` : `Complete ${t.title}`"
            @click.stop="emit('toggle', t)"
          >
            <Check :size="13" :stroke-width="3" />
          </button>
          <div class="text">
            <button type="button" class="title" @click.stop="emit('open', t)">{{ t.title }}</button>
            <div class="meta">
              <span v-if="showProject" class="meta-client">{{ t.place.agency?.single ? t.place.agency.name : t.place.project?.name }}</span>
              <span v-if="t.tag" class="tag">{{ t.tag }}</span>
              <span v-if="t.steps.length" class="steps" :title="`${progress(t)} of ${t.steps.length} steps done`">
                <ListChecks :size="13" />
                <span class="num">{{ progress(t) }}/{{ t.steps.length }}</span>
                <span class="bar"><i :style="{ width: (progress(t) / t.steps.length) * 100 + '%' }"></i></span>
              </span>
              <span v-if="t.description" class="notes">{{ t.description }}</span>
            </div>
          </div>
        </div>
        <div v-if="showProject" class="client">
          <span class="avatar" :class="'hue-' + hueFor(t.place.project?.name ?? '')">{{ initials(t.place.project?.name ?? '') }}</span>
          <div>
            <strong>{{ t.place.agency?.single ? t.place.agency.name : t.place.project?.name }}</strong>
            <small>{{ t.place.agency?.single ? 'Workspace' : t.place.agency?.name }}</small>
          </div>
        </div>
        <div class="status"><StatusPicker :status="t.status" :label="`Status of ${t.title}`" @change="emit('status', t, $event)" /></div>
        <div class="prio"><PriorityBadge :priority="t.priority" /></div>
        <div class="due-cell"><DueChip :date="t.date" :priority="t.priority" :done="t.status === 'Done'" /></div>
      </li>
    </TransitionGroup>
    <slot />
  </div>
</template>

<style scoped>
.list {
  overflow: hidden;
}

.head,
.row {
  display: grid;
  grid-template-columns: minmax(0, 2.6fr) minmax(150px, 1.2fr) 132px 96px 128px;
  align-items: center;
  gap: 16px;
  padding: 0 20px;
}

.no-project .head,
.no-project .row {
  grid-template-columns: minmax(0, 1fr) 132px 96px 128px;
}

.head {
  height: 40px;
  border-bottom: 1px solid var(--line);
  background: var(--surface-2);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
  position: relative;
}

.row {
  min-height: 68px;
  padding-top: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background 0.15s;
}

.row:last-child {
  border-bottom: 0;
}

.row:hover {
  background: var(--hover);
}

.main {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.check {
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: 1px;
  padding: 0;
  border: 1.5px solid var(--line-strong);
  border-radius: 7px;
  background: transparent;
  color: transparent;
  transition:
    background 0.2s,
    border-color 0.2s,
    color 0.2s,
    transform 0.2s var(--ease);
}

.check:hover {
  border-color: var(--st-done);
  color: color-mix(in srgb, var(--st-done) 60%, transparent);
}

.check.checked {
  background: var(--st-done);
  border-color: var(--st-done);
  color: var(--surface);
  transform: scale(1.05);
}

.text {
  min-width: 0;
}

.title {
  display: block;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--heading);
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 4px;
}

.done .title {
  color: var(--muted);
  text-decoration: line-through;
  text-decoration-color: var(--line-strong);
}

.meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 5px;
  min-width: 0;
  font-size: 12px;
  color: var(--muted);
}

.tag {
  flex: none;
  padding: 1px 7px;
  border-radius: 5px;
  border: 1px solid var(--line-strong);
  color: var(--text-soft);
  font-weight: 500;
}

.steps {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.bar {
  width: 32px;
  height: 4px;
  border-radius: 4px;
  background: var(--line-strong);
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  background: var(--st-done);
  transition: width 0.3s var(--ease);
}

.meta-client {
  display: none;
  flex: none;
  color: var(--text-soft);
  font-weight: 500;
}

.notes {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.client {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.client > div {
  min-width: 0;
}

.client strong,
.client small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.client strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.client small {
  font-size: 12px;
  color: var(--muted);
}

.done .client,
.done .prio {
  opacity: 0.6;
}

/* List animations */
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    transform 0.35s var(--ease),
    opacity 0.25s;
}

.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}

.row-leave-active {
  position: absolute;
  width: 100%;
}

@media (max-width: 1180px) {
  .head,
  .row {
    grid-template-columns: minmax(0, 2.4fr) minmax(140px, 1.1fr) 132px 120px;
  }

  .head span:nth-child(4),
  .prio {
    display: none;
  }

  .no-project .head,
  .no-project .row {
    grid-template-columns: minmax(0, 1fr) 132px 96px 120px;
  }

  /* Without the project column there is room for priority again. */
  .no-project .head span:nth-child(4),
  .no-project .prio {
    display: block;
  }
}

@media (max-width: 760px) {
  .head {
    display: none;
  }

  .row,
  .no-project .row {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'main main'
      'due status';
    gap: 10px;
    padding: 14px 16px;
  }

  .main {
    grid-area: main;
  }

  .client,
  .no-project .prio {
    display: none;
  }

  .meta-client {
    display: inline;
  }

  .notes {
    display: none;
  }

  .status {
    grid-area: status;
  }

  .due-cell {
    grid-area: due;
    padding-left: 34px;
  }
}
</style>
