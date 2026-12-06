// The 3D scene between two "spaces" of the app: in
// LockLens, switching the environment (production → staging, …). Leaving
// (warpTo): the logo flies from the sidebar to the center, spins in 3D and
// rushes at the viewer; a blue tunnel and hyperspace stars; "A → B"; a flash,
// then the page reloads. Arriving (arrive, before the app renders): the stars
// slow down, the scene opens from the center, and the logo flies back into
// place. The two halves are joined through sessionStorage. As in themefx.ts,
// elements are built with the DOM and styled through CSSOM because the
// Content Security Policy refuses inline style attributes.

const KEY = 'app-warp'
const OUT_MS = 1250
const IN_MS = 1150
const LOGO = '.side .logo'
let busy = false
const reduced = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
const label = (s: string) => (s ? String(s).toUpperCase() : '')

function build(kind: 'out' | 'in' | 'fade', from: string, to: string): HTMLElement {
  const root = document.createElement('div')
  root.className = `warp warp-${kind}`
  root.setAttribute('aria-hidden', 'true')
  const logo = document.querySelector(LOGO)
  const canvas = document.createElement('canvas')
  canvas.className = 'warp-stars'
  const tunnel = document.createElement('div')
  tunnel.className = 'warp-tunnel'
  for (let i = 0; i < 9; i++) {
    const r = document.createElement('i')
    r.style.setProperty('--k', String(i))
    tunnel.append(r)
  }
  const grid = document.createElement('div')
  grid.className = 'warp-grid'
  const text = document.createElement('div')
  text.className = 'warp-label'
  const f = document.createElement('span')
  f.className = 'from'
  f.textContent = from
  const arrow = document.createElement('b')
  arrow.textContent = '→'
  const t = document.createElement('span')
  t.className = 'to'
  t.textContent = to
  const small = document.createElement('small')
  small.textContent = kind === 'out' ? 'switching' : 'arrived'
  text.append(f, arrow, t, small)
  const wl = document.createElement('div')
  wl.className = 'warp-logo'
  const inner = document.createElement('span')
  inner.className = 'logo'
  if (logo) inner.append(...Array.from(logo.childNodes, (n) => n.cloneNode(true)))
  wl.append(inner)
  const ring = document.createElement('div')
  ring.className = 'warp-ring'
  const flash = document.createElement('div')
  flash.className = 'warp-flash'
  root.append(canvas, tunnel, grid, text, wl, ring, flash)
  document.body.appendChild(root)
  return root
}

/** Hyperspace streaks on a canvas: speed(t), t = 0..1 of the scene; returns a stop function. */
function stars(canvas: HTMLCanvasElement, speed: (t: number) => number, duration: number): () => void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = (canvas.width = innerWidth * dpr)
  const h = (canvas.height = innerHeight * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const cx = w / 2
  const cy = h / 2
  const far = Math.hypot(cx, cy)
  const pts = Array.from({ length: 520 }, () => ({ a: Math.random() * Math.PI * 2, z: Math.random(), blue: Math.random() < 0.55 }))
  const t0 = performance.now()
  let raf = 0
  const frame = (now: number) => {
    const t = Math.min(1, (now - t0) / duration)
    const v = speed(t)
    ctx.fillStyle = `rgba(0, 6, 21, ${0.28 + 0.5 * (1 - Math.min(1, v / 0.06))})`
    ctx.fillRect(0, 0, w, h)
    ctx.lineCap = 'round'
    for (const p of pts) {
      const r0 = Math.pow(p.z, 2.2) * far
      p.z += v * (0.35 + p.z)
      if (p.z > 1.05) {
        p.z = Math.random() * 0.08
        p.a = Math.random() * Math.PI * 2
        continue
      }
      const r1 = Math.pow(p.z, 2.2) * far
      const cos = Math.cos(p.a)
      const sin = Math.sin(p.a)
      ctx.strokeStyle = p.blue ? `rgba(92, 146, 255, ${0.25 + p.z * 0.75})` : `rgba(235, 242, 255, ${0.2 + p.z * 0.7})`
      ctx.lineWidth = (0.6 + p.z * 2.4) * dpr
      ctx.beginPath()
      ctx.moveTo(cx + cos * r0, cy + sin * r0)
      ctx.lineTo(cx + cos * (r1 + 2), cy + sin * (r1 + 2))
      ctx.stroke()
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}

/**
 * Leaves for `url` (a full page load); from and to name the two spaces.
 * `before` runs just before the page goes (for example to save the choice).
 */
export function warpTo(url: string, from: string, to: string, before?: () => void) {
  if (busy) return
  busy = true
  from = label(from)
  to = label(to)
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ from, to, at: Date.now() }))
  } catch {
    // private window: no arrival half
  }
  const go = () => {
    before?.()
    location.href = url
  }
  if (reduced()) {
    const veil = build('fade', from, to)
    requestAnimationFrame(() => veil.classList.add('on'))
    setTimeout(go, 260)
    return
  }
  const scene = build('out', from, to)
  const src = document.querySelector<HTMLElement>(LOGO)
  const logo = scene.querySelector('.warp-logo')
  const box = src ? src.getBoundingClientRect() : { left: innerWidth / 2 - 17, top: innerHeight / 2 - 17, width: 34, height: 34 }
  const dx = box.left + box.width / 2 - innerWidth / 2
  const dy = box.top + box.height / 2 - innerHeight / 2
  if (src) src.style.visibility = 'hidden'
  logo?.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(1) rotateY(0deg)`, filter: 'drop-shadow(0 0 0 #5c92ff)' },
      { transform: 'translate(0, 0) scale(3.2) rotateY(540deg) rotateX(18deg)', filter: 'drop-shadow(0 0 28px #5c92ff)', offset: 0.45 },
      { transform: 'translate(0, 0) scale(4.2) rotateY(720deg) rotateX(0deg)', filter: 'drop-shadow(0 0 40px #5c92ff)', offset: 0.7 },
      { transform: 'translate(0, 0) scale(26) rotateY(760deg) translateZ(200px)', opacity: 0, filter: 'drop-shadow(0 0 80px #5c92ff)' },
    ],
    { duration: OUT_MS, easing: 'cubic-bezier(.7, 0, .2, 1)', fill: 'forwards' },
  )
  requestAnimationFrame(() => scene.classList.add('on'))
  const canvas = scene.querySelector('canvas')
  if (canvas) stars(canvas, (t) => 0.002 + Math.pow(t, 2.4) * 0.09, OUT_MS)
  setTimeout(go, OUT_MS - 40)
  addEventListener(
    'pageshow',
    (ev) => {
      if (ev.persisted) {
        scene.remove()
        if (src) src.style.visibility = ''
        busy = false
      }
    },
    { once: true },
  )
}

/** The arrival half: call once, before the app renders. Does nothing unless a warp just happened. */
export function arrive() {
  let note: { from: string; to: string; at: number } | null = null
  try {
    note = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    sessionStorage.removeItem(KEY)
  } catch {
    // none
  }
  if (!note || Date.now() - note.at > 12000) return
  if (reduced()) {
    const veil = build('fade', note.from, note.to)
    veil.classList.add('on')
    requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.remove('on')))
    setTimeout(() => veil.remove(), 400)
    return
  }
  const scene = build('in', note.from, note.to)
  scene.classList.add('on')
  document.documentElement.classList.add('warp-landing')
  const canvas = scene.querySelector('canvas')
  const stop = canvas ? stars(canvas, (t) => 0.09 * Math.pow(1 - t, 2.2) + 0.001, IN_MS) : () => {}
  // The logo flies on its own layer: the opening hole of the scene would cut it.
  const layer = document.createElement('div')
  layer.className = 'warp-float'
  layer.setAttribute('aria-hidden', 'true')
  const logo = scene.querySelector<HTMLElement>('.warp-logo')
  if (logo) layer.appendChild(logo)
  document.body.appendChild(layer)
  let dst: HTMLElement | null = null
  const fly = (tries: number) => {
    dst = document.querySelector<HTMLElement>(LOGO)
    if (!dst && tries > 0) {
      requestAnimationFrame(() => fly(tries - 1))
      return
    }
    if (dst) dst.style.visibility = 'hidden'
    const inner = logo?.firstElementChild
    if (inner && !inner.childNodes.length && dst) inner.append(...Array.from(dst.childNodes, (n) => n.cloneNode(true)))
    const box = dst ? dst.getBoundingClientRect() : null
    const dx = box ? box.left + box.width / 2 - innerWidth / 2 : 0
    const dy = box ? box.top + box.height / 2 - innerHeight / 2 : 0
    logo
      ?.animate(
        [
          { transform: 'translate(0, 0) scale(9) rotateY(-300deg) rotateX(25deg)', opacity: 0 },
          { transform: 'translate(0, 0) scale(4) rotateY(-120deg) rotateX(10deg)', opacity: 1, offset: 0.35 },
          { transform: `translate(${dx}px, ${dy}px) scale(1) rotateY(0deg) rotateX(0deg)`, opacity: 1 },
        ],
        { duration: IN_MS, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' },
      )
      .finished.then(() => {
        if (dst) dst.style.visibility = ''
      })
      .catch(() => {})
  }
  requestAnimationFrame(() => fly(120))
  requestAnimationFrame(() => requestAnimationFrame(() => scene.classList.add('open')))
  setTimeout(() => {
    stop()
    scene.remove()
    layer.remove()
    // Always give the logo back, even when an animation was cut short.
    if (dst) dst.style.visibility = ''
    document.documentElement.classList.remove('warp-landing')
  }, IN_MS + 80)
}
