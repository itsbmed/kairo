<script setup>
// A status pill with a native select laid over it: quick to change from a row, and works with keyboard and touch.
import { ChevronDown } from 'lucide-vue-next'
import { STATUSES, statusKey } from '../lib/tasks.js'

defineProps({ status: { type: String, required: true }, label: String })
const emit = defineEmits(['change'])
</script>

<template>
  <span class="pill" :class="'st-' + statusKey(status)" @click.stop>
    <i aria-hidden="true"></i>
    <span>{{ status }}</span>
    <ChevronDown :size="13" class="chev" aria-hidden="true" />
    <select :value="status" :aria-label="label || 'Status'" @change="emit('change', $event.target.value)">
      <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
    </select>
  </span>
</template>

<style scoped>
.pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 8px 0 10px;
  border-radius: 999px;
  background: var(--st-bg);
  color: var(--st);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition: box-shadow 0.15s;
}

.pill:hover {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--st) 40%, transparent);
}

.pill:focus-within {
  box-shadow: var(--focus);
}

i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.st-done i {
  box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 25%, transparent);
}

.chev {
  opacity: 0.6;
}

select {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
</style>
