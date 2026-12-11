<script setup>
import { computed } from 'vue'
import { CalendarClock, CircleAlert, Hourglass, Layers3 } from 'lucide-vue-next'
import AnimatedNumber from './AnimatedNumber.vue'
import DueChip from './DueChip.vue'

const props = defineProps({ summary: { type: Object, required: true } })
const emit = defineEmits(['open', 'filter'])

const attention = computed(() => [...props.summary.overdue, ...props.summary.dueToday].sort((a, b) => a.date.localeCompare(b.date)))

const stats = computed(() => [
  { key: 'open', label: 'Open', value: props.summary.open, note: `${props.summary.inProgress} in progress`, icon: Layers3, filter: 'Open' },
  { key: 'overdue', label: 'Overdue', value: props.summary.overdue.length, note: props.summary.overdue.length ? 'past their due date' : 'nothing late', icon: CircleAlert, tone: props.summary.overdue.length ? 'danger' : '' },
  { key: 'week', label: 'Due this week', value: props.summary.dueToday.length + props.summary.upcoming.length, note: `${props.summary.dueToday.length} due today`, icon: CalendarClock },
  { key: 'waiting', label: 'Waiting on reply', value: props.summary.waiting.length, note: 'from clients', icon: Hourglass, filter: 'Waiting' },
])
</script>

<template>
  <section class="overview" aria-label="Overview">
    <div class="stats">
      <component
        :is="s.filter ? 'button' : 'div'"
        v-for="s in stats"
        :key="s.key"
        :type="s.filter ? 'button' : undefined"
        class="stat card"
        :class="[s.tone, { link: s.filter }]"
        @click="s.filter && emit('filter', s.filter)"
      >
        <span class="stat-label"><component :is="s.icon" :size="15" /> {{ s.label }}</span>
        <strong><AnimatedNumber :value="s.value" /></strong>
        <small>{{ s.note }}</small>
      </component>
    </div>

    <div class="focus card">
      <div class="col">
        <h2><span class="pulse" :class="{ calm: !attention.length }"></span> Needs attention</h2>
        <ul v-if="attention.length">
          <li v-for="t in attention" :key="t.id">
            <button type="button" @click="emit('open', t)">
              <span class="title">{{ t.title }}</span>
              <span class="client">{{ t.place.label }}</span>
              <DueChip :date="t.date" compact />
            </button>
          </li>
        </ul>
        <p v-else class="empty">Nothing overdue or due today. A good moment for the bigger work.</p>
      </div>
      <div class="col">
        <h2>This week</h2>
        <ul v-if="summary.upcoming.length">
          <li v-for="t in summary.upcoming.slice(0, 5)" :key="t.id">
            <button type="button" @click="emit('open', t)">
              <span class="title">{{ t.title }}</span>
              <span class="client">{{ t.place.label }}</span>
              <DueChip :date="t.date" compact />
            </button>
          </li>
        </ul>
        <p v-else class="empty">No due dates in the next seven days.</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.overview {
  grid-template-columns: minmax(0, 1fr);
  display: grid;
  gap: 14px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 18px 20px;
  border-radius: var(--radius);
  text-align: left;
  color: inherit;
  font: inherit;
  transition:
    border-color 0.15s,
    transform 0.2s var(--ease);
}

.stat.link:hover {
  border-color: var(--line-strong);
  transform: translateY(-2px);
}

.stat-label {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-soft);
}

.stat-label svg {
  color: var(--accent-text);
}

.stat strong {
  font: 700 32px/1.1 var(--display);
  letter-spacing: -0.03em;
  color: var(--heading);
}

.stat small {
  font-size: 12px;
  color: var(--muted);
}

.stat.danger {
  border-color: color-mix(in srgb, var(--danger) 35%, transparent);
  background: linear-gradient(180deg, var(--danger-soft), transparent 70%), var(--surface);
}

.stat.danger strong,
.stat.danger svg {
  color: var(--danger);
}

.focus {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-radius: var(--radius);
}

.col {
  padding: 18px 20px;
  min-width: 0;
}

.col + .col {
  border-left: 1px solid var(--line);
}

h2 {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 15px;
  margin-bottom: 8px;
}

.pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--danger);
  box-shadow: 0 0 0 0 var(--danger);
  animation: pulse 2.4s infinite;
}

.pulse.calm {
  background: var(--st-done);
  animation: none;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--danger) 50%, transparent);
  }
  70%,
  100% {
    box-shadow: 0 0 0 8px transparent;
  }
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

li + li {
  border-top: 1px solid var(--line);
}

li button {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  margin: 0 -8px;
  width: calc(100% + 16px);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  text-align: left;
}

li button:hover {
  background: var(--hover);
}

.title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--heading);
  font-weight: 500;
}

.client {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}

.empty {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--muted);
}

@media (max-width: 1080px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .stats {
    gap: 10px;
  }

  .stat {
    padding: 14px;
  }

  .stat strong {
    font-size: 26px;
  }

  .focus {
    grid-template-columns: 1fr;
  }

  .col + .col {
    border-left: 0;
    border-top: 1px solid var(--line);
  }

  .client {
    display: none;
  }

  li button {
    grid-template-columns: minmax(0, 1fr) auto;
  }
}
</style>
