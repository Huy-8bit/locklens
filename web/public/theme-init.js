// Applies the saved theme before the first paint, so a dark page does not
// flash light. A file rather than an inline script: the Content Security
// Policy allows scripts from 'self' only.
try {
  var m = localStorage.getItem('theme-mode')
  // The choice of earlier versions (light or dark only) carries over.
  var old = localStorage.getItem('locklens-theme')
  if (!m && (old === 'light' || old === 'dark')) {
    m = old
    localStorage.setItem('theme-mode', m)
  }
  if (m === 'light' || m === 'dark') document.documentElement.dataset.theme = m
} catch (e) {
  // storage unavailable: follow the system
}
