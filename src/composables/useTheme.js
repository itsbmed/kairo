// Light / dark theme. Kairo starts dark; a manual choice is remembered.
// index.html applies the stored theme before the first paint, so there is no flash.
import { ref } from 'vue'

const KEY = 'kairo-theme'
const META = { dark: '#0e1310', light: '#f4f5f0' }

function initial() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore
  }
  return 'dark'
}

const theme = ref(initial())
apply(theme.value)

function apply(value) {
  document.documentElement.dataset.theme = value
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[value])
}

function set(value, origin) {
  if (value === theme.value) return
  const run = () => {
    theme.value = value
    apply(value)
  }
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // ignore
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced) return run()

  // Circular reveal growing out of the toggle button.
  const x = origin?.x ?? innerWidth - 40
  const y = origin?.y ?? 40
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const t = document.startViewTransition(run)
  t.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  })
}

export function useTheme() {
  return {
    theme,
    toggle: (e) => {
      const b = e?.currentTarget?.getBoundingClientRect()
      set(theme.value === 'dark' ? 'light' : 'dark', b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : undefined)
    },
  }
}
