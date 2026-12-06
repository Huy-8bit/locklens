import { useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AlertTriangle, Eye, EyeOff, Lock, ScanSearch, User } from 'lucide-react'
import { ApiError } from '../api/client'
import { useAuth } from '../auth'
import { cx } from '../components/ui'

// The last user name is remembered per browser as a convenience only.
const LAST_USER = 'locklens-last-user'

function lastUser(): string {
  try {
    return localStorage.getItem(LAST_USER) ?? ''
  } catch {
    return ''
  }
}

function rememberUser(name: string) {
  try {
    localStorage.setItem(LAST_USER, name)
  } catch {
    // storage unavailable: nothing to remember
  }
}

/** A sentence for the sign-in error, by API error code. */
function signInError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'invalid_credentials') return 'The username or password is not correct.'
    if (err.code === 'rate_limited') return 'Too many failed attempts. Wait a minute, then try again.'
    if (err.code === 'network') return 'Cannot reach the LockLens server. Check that it is running.'
  }
  return err instanceof Error ? err.message : 'Sign-in failed.'
}

function Feature({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="login-feature">
      <span className="block font-display text-[17px] font-bold text-[var(--code-ink)]">{title}</span>
      <span className="mt-1 block text-sm leading-relaxed text-[var(--code-dim)]">{children}</span>
    </li>
  )
}

function Brand({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden className="logo">
        <ScanSearch className="h-[19px] w-[19px]" strokeWidth={2.2} />
      </span>
      <span className="leading-tight">
        <span className={cx('brand-name block', inverted ? 'text-[var(--code-ink)]' : 'text-ink')}>LockLens</span>
        <span className={cx('block font-mono text-[11px]', inverted ? 'text-[var(--code-dim)]' : 'text-muted')}>postgres · monitoring &amp; investigation</span>
      </span>
    </span>
  )
}

const fieldCls = 'field h-11 pl-10 pr-3 text-[15px]'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [username, setUsername] = useState(lastUser)
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password)
      rememberUser(username.trim())
      const next = params.get('next')
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/', { replace: true })
    } catch (err) {
      setError(signInError(err))
      setPassword('')
      passwordRef.current?.focus()
    } finally {
      setBusy(false)
    }
  }
  const caps = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'))

  return (
    <main className="grid min-h-screen bg-page lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside aria-label="About LockLens" className="login-aside relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div aria-hidden className="login-grid" />
        <div className="relative">
          <Brand inverted />
        </div>
        <div className="relative max-w-lg">
          <p className="label-k !text-[var(--code-dim)]">01/ observe-only postgres monitoring</p>
          <h2 className="mt-3 text-[44px] leading-[1.05] font-extrabold tracking-[-0.02em] text-[var(--code-ink)]">
            See what your PostgreSQL is doing, <span className="text-action-glow">and why.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-[var(--code-dim)]">One place for your fleet: live sessions, queries, blocking, replication, and incidents with the evidence to explain them.</p>
          <ul className="mt-10 space-y-6">
            <Feature title="Live workload">Sessions, connections, and every statement grouped by type, across instances and environments.</Feature>
            <Feature title="Root causes, not just charts">Blocking chains with their root blocker, replication lag, and incidents recorded with evidence.</Feature>
            <Feature title="Observe-only by design">Read-only roles and transactions. LockLens never kills sessions or changes your servers.</Feature>
          </ul>
        </div>
        <p className="relative font-mono text-[11px] tracking-[.06em] text-[var(--code-dim)] uppercase">Open source · MIT licensed</p>
      </aside>

      <section className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>
          <form onSubmit={(e) => void submit(e)} aria-labelledby="login-title" className="card space-y-5 p-7">
            <div>
              <p className="label-k">Sign in</p>
              <h1 id="login-title" className="mt-1 text-[30px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
                Sign in to LockLens
              </h1>
              <p className="mt-1.5 text-[15px] text-ink-2">Use your LockLens account. Ask an administrator if you need one.</p>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2.5 border border-crit-mark/50 bg-crit-soft px-3.5 py-3 text-sm text-crit">
                <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-sm font-semibold text-ink">
                Username
              </label>
              <div className="relative">
                <User aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 stroke-[1.75] text-muted" />
                <input id="login-username" className={fieldCls} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus={!username} value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-ink">
                Password
              </label>
              <div className="relative">
                <Lock aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 stroke-[1.75] text-muted" />
                <input
                  id="login-password"
                  ref={passwordRef}
                  className={cx(fieldCls, 'pr-11')}
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus={!!username}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={caps}
                  onKeyDown={caps}
                  aria-describedby={capsLock ? 'login-caps' : undefined}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Hide characters' : 'Show characters'}
                  aria-controls="login-password"
                  aria-pressed={show}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-ctl-hover hover:text-ink"
                >
                  {show ? <EyeOff aria-hidden className="h-[18px] w-[18px]" /> : <Eye aria-hidden className="h-[18px] w-[18px]" />}
                </button>
              </div>
              {capsLock && (
                <p id="login-caps" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-warn">
                  <AlertTriangle aria-hidden className="h-3.5 w-3.5" /> Caps Lock is on
                </p>
              )}
            </div>

            <button type="submit" disabled={busy} className="btn primary h-11 w-full text-[15px]">
              {busy && <span aria-hidden className="spinner !border-black/25 !border-t-black" />}
              Sign in
            </button>
          </form>

          <p className="mt-8 flex items-center justify-center gap-2 font-mono text-[11px] text-muted">
            <span aria-hidden className="dot dot-good" />
            LockLens only reads from your databases.
          </p>
        </div>
      </section>
    </main>
  )
}
