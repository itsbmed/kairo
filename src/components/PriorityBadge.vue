<script setup>
import { computed } from 'vue'

const props = defineProps({ priority: { type: String, required: true }, compact: Boolean })
const level = computed(() => ({ 'Extra high': 5, High: 4, Medium: 3, Normal: 2, Low: 1 })[props.priority] ?? 2)
</script>

<template>
  <span class="priority" :class="priority.toLowerCase().replaceAll(' ', '-')" :title="priority + ' priority'">
    <span class="bars" aria-hidden="true">
      <i v-for="n in 5" :key="n" :class="{ on: n <= level }" :style="{ height: 4 + n * 2 + 'px' }"></i>
    </span>
    <span :class="{ 'sr-only': compact }">{{ priority }}</span>
  </span>
</template>

<style scoped>
.priority {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-soft);
}

.bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 13px;
}

i {
  width: 3px;
  border-radius: 2px;
  background: var(--line-strong);
}

.extra-high i.on,
.high i.on {
  background: var(--danger);
}

.medium i.on {
  background: var(--warn);
}

.normal i.on,
.low i.on {
  background: var(--muted);
}
</style>
