// View preferences remembered per browser: layout, sort and status tab.
import { reactive, watch } from 'vue'
import { read, write } from '../lib/storage.js'
import { SORTS, STATUS_FILTERS } from '../lib/tasks.js'

const KEY = 'kairo-prefs-v1'
const saved = read(KEY, {})

const prefs = reactive({
  layout: saved.layout === 'board' ? 'board' : 'list',
  sort: saved.sort in SORTS ? saved.sort : 'due',
  status: STATUS_FILTERS.includes(saved.status) ? saved.status : 'Open',
})

watch(prefs, (value) => write(KEY, value))

export function usePrefs() {
  return prefs
}
