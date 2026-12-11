<script setup>
// Counts smoothly to the new value instead of jumping.
import { onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({ value: { type: Number, required: true } })
const shown = ref(props.value)
let frame

watch(
  () => props.value,
  (to) => {
    cancelAnimationFrame(frame)
    const from = shown.value
    const start = performance.now()
    const step = (now) => {
      const p = Math.min(1, (now - start) / 420)
      shown.value = Math.round(from + (to - from) * (1 - (1 - p) ** 3))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  },
)

onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <span class="num">{{ shown }}</span>
</template>
