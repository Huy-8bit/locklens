// The light ⇄ dark transition: the new theme spreads as a circle from the
// point that was clicked (View Transitions), with a glowing blue edge. The
// overlay is built with the DOM and styled through CSSOM: the Content
// Security Policy (style-src 'self') refuses inline style attributes.

const REVEAL_MS = 950
const SCENE_MS = 1400
let running: ViewTransition | null = null

function el(cls: string, vars: Record<string, string> = {}): HTMLElement {
  const n = document.createElement('div')
  n.className = cls
  for (const [k, v] of Object.entries(vars)) n.style.setProperty(k, v)
  return n
}

function scene(x: number, y: number, R: number): HTMLElement {
  const fx = el('tfx', { '--x': `${x}px`, '--y': `${y}px`, '--R': `${R}px`, '--reveal': `${REVEAL_MS}ms` })
  fx.setAttribute('aria-hidden', 'true')
  fx.append(el('tfx-ring'), el('tfx-glow'))
  return fx
}

/**
 * Runs the scene. set applies the theme; to is the theme being applied; at
 * is the click point. Returns false when it cannot run (the caller fades).
 */
export function themeScene(set: () => void, to: 'light' | 'dark', at: { x: number; y: number } | null): boolean {
  if (typeof document.startViewTransition !== 'function') return false
  if (running) {
    try {
      running.skipTransition()
    } catch {
      // already finished
    }
  }
  document.querySelectorAll('.tfx').forEach((n) => n.remove())
  const x = at?.x ?? innerWidth - 60
  const y = at?.y ?? 40
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const root = document.documentElement
  const fx = scene(x, y, R)
  let done = false
  const update = () => {
    if (done) return
    done = true
    set()
    document.body.appendChild(fx)
  }
  root.classList.add('tfx-on')
  const vt = document.startViewTransition(update)
  running = vt
  // Some browsers never call back (headless Chrome): change the theme anyway.
  const fallback = setTimeout(update, 250)
  vt.ready
    .then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: REVEAL_MS, easing: 'cubic-bezier(.65, 0, .25, 1)', pseudoElement: '::view-transition-new(root)' })
      root.animate(
        { filter: ['none', to === 'dark' ? 'brightness(.8) saturate(.7) blur(1.5px)' : 'brightness(1.15) saturate(.8) blur(1.5px)'] },
        { duration: REVEAL_MS, easing: 'ease-in', fill: 'forwards', pseudoElement: '::view-transition-old(root)' },
      )
    })
    .catch(() => {})
  const end = () => {
    clearTimeout(fallback)
    update()
    root.classList.remove('tfx-on')
    if (running === vt) running = null
  }
  vt.finished.then(end, end)
  setTimeout(() => fx.remove(), SCENE_MS)
  return true
}
