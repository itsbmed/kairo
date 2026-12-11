// One toast at a time, with an optional undo. Replaces confirm() for reversible actions.
import { ref } from 'vue'

const toast = ref(null)
let timer

function show(message, undo) {
  clearTimeout(timer)
  toast.value = { id: Date.now(), message, undo }
  timer = setTimeout(dismiss, undo ? 6000 : 3200)
}

function dismiss() {
  clearTimeout(timer)
  toast.value = null
}

function runUndo() {
  toast.value?.undo?.()
  dismiss()
}

export function useToast() {
  return { toast, show, dismiss, runUndo }
}
