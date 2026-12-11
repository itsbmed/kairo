<script setup>
import { useToast } from '../composables/useToast.js'

const { toast, runUndo, dismiss } = useToast()
</script>

<template>
  <div class="toast-host" role="status" aria-live="polite">
    <Transition name="toast">
      <div v-if="toast" :key="toast.id" class="toast">
        <span>{{ toast.message }}</span>
        <button v-if="toast.undo" type="button" class="undo" @click="runUndo">Undo</button>
        <button v-else type="button" class="undo" @click="dismiss">OK</button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-host {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 40;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 10px 10px 18px;
  border-radius: 12px;
  background: var(--heading);
  color: var(--bg);
  font-size: 13px;
  font-weight: 500;
  box-shadow: var(--pop-shadow);
  pointer-events: auto;
  white-space: nowrap;
}

.undo {
  border: 0;
  border-radius: 8px;
  padding: 6px 10px;
  background: transparent;
  color: inherit;
  font-weight: 700;
  opacity: 0.85;
}

.undo:hover {
  opacity: 1;
  background: color-mix(in srgb, var(--bg) 12%, transparent);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    transform 0.3s var(--ease),
    opacity 0.2s;
}

.toast-enter-from,
.toast-leave-to {
  transform: translateY(16px) scale(0.97);
  opacity: 0;
}
</style>
