// Tiny hash router: #/ (home), #/a/<agencyId>, #/p/<projectId>[/notes]. Hash links keep the back button,
// reloads and bookmarks working without a server.
import { ref } from 'vue'

function parse() {
  const [, kind, id, tab] = location.hash.replace(/^#/, '').split('/')
  if (kind === 'a' && id) return { name: 'agency', id: decodeURIComponent(id) }
  if (kind === 'p' && id) return { name: 'project', id: decodeURIComponent(id), tab: tab === 'notes' ? 'notes' : 'tasks' }
  return { name: 'home' }
}

const route = ref(parse())
window.addEventListener('hashchange', () => {
  const next = parse()
  // Switching tabs inside a project keeps the scroll position; new pages start at the top.
  if (next.name !== route.value.name || next.id !== route.value.id) window.scrollTo({ top: 0 })
  route.value = next
})

export const linkTo = {
  home: () => '#/',
  agency: (id) => `#/a/${encodeURIComponent(id)}`,
  project: (id, tab) => `#/p/${encodeURIComponent(id)}${tab === 'notes' ? '/notes' : ''}`,
}

export function go(href, { replace = false } = {}) {
  if (location.hash === href) return
  if (replace) {
    history.replaceState(null, '', href)
    route.value = parse()
  } else location.hash = href
}

export function useRoute() {
  return route
}
