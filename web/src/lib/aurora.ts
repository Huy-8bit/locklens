// The page background: an aurora of four soft colour fields that drift and
// swap places continuously (CSS keyframes on transform only, so the page is
// never repainted for it), lean a little towards the mouse, and a glow that
// trails the pointer. Touch-only devices get the drift without the pointer
// effects; reduced motion gets a still gradient. Elements are styled through
// CSSOM: the Content Security Policy (style-src 'self') refuses inline style
// attributes.

export function startAurora(): void {
  if (typeof document === 'undefined' || typeof matchMedia !== 'function') return
  const root = document.createElement('div')
  root.className = 'aurora'
  root.setAttribute('aria-hidden', 'true')
  const drift = document.createElement('div')
  drift.className = 'aurora-drift'
  for (let i = 0; i < 4; i++) drift.append(document.createElement('i'))
  root.append(drift)
  document.body.prepend(root)

  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const spot = document.createElement('div')
  spot.className = 'aurora-spot'
  root.append(spot)

  let x = innerWidth * 0.75
  let y = innerHeight * 0.15
  let frame = 0
  const paint = () => {
    frame = 0
    spot.style.transform = `translate3d(${x}px, ${y}px, 0)`
    // The colour fields lean up to 40px towards the pointer.
    drift.style.transform = `translate3d(${((x / innerWidth - 0.5) * 80).toFixed(1)}px, ${((y / innerHeight - 0.5) * 80).toFixed(1)}px, 0)`
  }
  paint()
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return
      x = e.clientX
      y = e.clientY
      spot.classList.add('on')
      if (!frame) frame = requestAnimationFrame(paint)
    },
    { passive: true },
  )
  document.documentElement.addEventListener('mouseleave', () => spot.classList.remove('on'))
}
