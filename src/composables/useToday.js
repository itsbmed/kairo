// Today's date as a ref that rolls over at midnight and when the tab comes back after a while,
// so "overdue" and "today" stay correct in a tab left open overnight.
import { ref } from 'vue'
import { localDate } from '../lib/tasks.js'

const today = ref(localDate())

function refresh() {
  const now = localDate()
  if (now !== today.value) today.value = now
}

if (typeof window !== 'undefined') {
  setInterval(refresh, 60000)
  document.addEventListener('visibilitychange', refresh)
}

export function useToday() {
  return today
}
