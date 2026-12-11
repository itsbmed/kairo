<script setup>
import { computed } from 'vue'
import { Moon, Sun } from 'lucide-vue-next'
import { useTheme } from '../composables/useTheme.js'

const { theme, toggle } = useTheme()
const label = computed(() => (theme.value === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'))
</script>

<template>
  <button type="button" class="icon-btn toggle" :aria-label="label" :title="label" @click="toggle">
    <Transition name="spin" mode="out-in">
      <Sun v-if="theme === 'dark'" key="sun" :size="18" />
      <Moon v-else key="moon" :size="18" />
    </Transition>
  </button>
</template>

<style scoped>
.toggle {
  border: 1px solid var(--line);
}

.spin-enter-active,
.spin-leave-active {
  transition:
    transform 0.25s var(--ease),
    opacity 0.2s;
}

.spin-enter-from {
  transform: rotate(-90deg) scale(0.6);
  opacity: 0;
}

.spin-leave-to {
  transform: rotate(90deg) scale(0.6);
  opacity: 0;
}
</style>
