<script setup>
import { computed } from 'vue'
import { CalendarDays } from 'lucide-vue-next'
import { daysBetween, dueInfo } from '../lib/tasks.js'
import { useToday } from '../composables/useToday.js'

const props = defineProps({ date: String, done: Boolean, compact: Boolean, priority: String })
const today = useToday()
const remaining = computed(() => {
  if (!props.date || props.done || !['High', 'Extra high'].includes(props.priority)) return ''
  const days = daysBetween(today.value, props.date)
  return days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `${days}d left`
})
const info = computed(() => dueInfo(props.date, today.value, props.done))
</script>

<template>
  <span class="due" :class="[info.tone, { compact }]" :title="date || undefined">
    <CalendarDays v-if="!compact" :size="14" aria-hidden="true" />
    {{ remaining || info.label }}
  </span>
</template>

<style scoped>
.due {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-soft);
  white-space: nowrap;
}

.due svg {
  color: var(--muted);
}

.none,
.done {
  color: var(--muted);
}

.overdue,
.today {
  padding: 3px 8px;
  margin-left: -8px;
  border-radius: 6px;
  font-weight: 600;
}

.overdue {
  color: var(--danger);
  background: var(--danger-soft);
}

.today {
  color: var(--warn);
  background: var(--warn-soft);
}

.overdue svg,
.today svg {
  color: currentColor;
}

.compact {
  font-size: 12px;
}

.compact.overdue,
.compact.today {
  margin-left: 0;
  padding: 2px 7px;
}
</style>
