<script setup>
import { ref } from 'vue'
import { ArrowDownUp, Columns3, List, Search, X } from 'lucide-vue-next'
import { SORTS, STATUS_FILTERS } from '../lib/tasks.js'

defineProps({ counts: { type: Object, required: true } })
const query = defineModel('query', { type: String, default: '' })
const status = defineModel('status', { type: String, default: 'Open' })
const sort = defineModel('sort', { type: String, default: 'due' })
const layout = defineModel('layout', { type: String, default: 'list' })

const searchInput = ref(null)
defineExpose({ focusSearch: () => searchInput.value?.focus() })
</script>

<template>
  <div class="toolbar">
    <div v-if="layout === 'list'" class="tabs" role="tablist" aria-label="Filter by status">
      <button
        v-for="f in STATUS_FILTERS"
        :key="f"
        type="button"
        role="tab"
        :aria-selected="status === f"
        :class="{ active: status === f }"
        @click="status = f"
      >
        {{ f }} <span class="num">{{ counts[f] }}</span>
      </button>
    </div>
    <div v-else class="tabs-placeholder">Drag cards between columns to change their status.</div>

    <div class="controls">
      <label class="search">
        <Search :size="15" aria-hidden="true" />
        <input ref="searchInput" v-model="query" type="search" placeholder="Search tasks" aria-label="Search tasks" @keydown.esc="query = ''" />
        <button v-if="query" type="button" class="clear" aria-label="Clear search" @click="query = ''"><X :size="14" /></button>
        <kbd v-else aria-hidden="true">/</kbd>
      </label>
      <label class="sort" title="Sort">
        <ArrowDownUp :size="15" aria-hidden="true" />
        <select v-model="sort" aria-label="Sort tasks">
          <option v-for="(label, key) in SORTS" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <div class="segmented" role="group" aria-label="Layout">
        <button type="button" :aria-pressed="layout === 'list'" title="List" @click="layout = 'list'"><List :size="16" /><span class="sr-only">List</span></button>
        <button type="button" :aria-pressed="layout === 'board'" title="Board" @click="layout = 'board'"><Columns3 :size="16" /><span class="sr-only">Board</span></button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.tabs {
  display: flex;
  gap: 2px;
  padding: 3px;
  border-radius: 11px;
  background: var(--surface);
  border: 1px solid var(--line);
  overflow-x: auto;
  scrollbar-width: none;
}

.tabs button {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-soft);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition:
    background 0.15s,
    color 0.15s;
}

.tabs button:hover {
  color: var(--heading);
}

.tabs button.active {
  background: var(--surface-2);
  color: var(--heading);
  font-weight: 600;
  box-shadow:
    0 0 0 1px var(--line-strong),
    0 2px 6px -2px rgba(0, 0, 0, 0.25);
}

.tabs span {
  font-size: 11px;
  color: var(--muted);
}

.tabs button.active span {
  color: var(--accent-text);
}

.tabs-placeholder {
  font-size: 13px;
  color: var(--muted);
}

.controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search,
.sort {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--well);
  color: var(--muted);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.search:focus-within,
.sort:focus-within {
  border-color: var(--accent-text);
  box-shadow: var(--focus);
}

.search input {
  width: 180px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--heading);
  font-size: 13px;
}

.search input::-webkit-search-cancel-button {
  display: none;
}

.search input::placeholder {
  color: var(--muted);
}

.clear {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: var(--hover);
  color: var(--text-soft);
}

.sort select {
  appearance: none;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
}

.sort select option {
  background: var(--surface);
}

.segmented {
  display: flex;
  padding: 3px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--well);
}

.segmented button {
  display: grid;
  place-items: center;
  width: 32px;
  height: 30px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
}

.segmented button[aria-pressed='true'] {
  background: var(--accent-soft);
  color: var(--accent-text);
}

@media (max-width: 760px) {
  .toolbar {
    flex-direction: column;
    flex-wrap: nowrap;
    align-items: stretch;
    gap: 10px;
  }

  .controls {
    order: -1;
  }

  .search {
    flex: 1;
  }

  .search input {
    width: 100%;
  }

  .search kbd {
    display: none;
  }

  /* Icon-only on phones; the select covers the whole button. */
  .sort {
    position: relative;
  }

  .sort select {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
  }

  .tabs-placeholder {
    display: none;
  }
}
</style>
