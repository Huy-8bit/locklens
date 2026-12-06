import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router'
import {
  Bell,
  Cable,
  ChevronDown,
  CircleUser,
  Database,
  FolderTree,
  Gauge,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  ScanSearch,
  ScrollText,
  Search,
  Settings,
  SquareTerminal,
  Sun,
  TriangleAlert,
  Users,
  Wand,
  X,
} from 'lucide-react'
import { useFleet, useIncidents, useSystem } from '../api/hooks'
import type { Permission, SystemResponse } from '../api/types'
import { ROLE_LABEL, useAuth, useCan } from '../auth'
import { useEventStream } from '../lib/events'
import { persistEnv, useScope } from '../lib/scope'
import { MODES, useThemeMode, type ThemeMode } from '../lib/theme'
import { warpTo } from '../lib/warp'
import { CommandPalette } from './CommandPalette'
import { TimeRangePicker } from './TimeRangePicker'
import { cx, SeverityBadge } from './ui'

/** Numeric route parameter, or 0. */
export function useNumParam(name: string): number {
  const v = Number(useParams()[name])
  return Number.isInteger(v) && v > 0 ? v : 0
}

interface NavEntry {
  to: string
  label: string
  icon: ReactNode
  perm?: Permission
}

/** The side menu; PageHeader reads it for the breadcrumbs. */
const NAV: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Monitor',
    items: [
      { to: '/overview', label: 'Overview', icon: <LayoutDashboard /> },
      { to: '/databases', label: 'Databases', icon: <Database /> },
      { to: '/topology', label: 'Topology', icon: <Network /> },
    ],
  },
  {
    label: 'Workload',
    items: [
      { to: '/queries', label: 'Queries', icon: <ScrollText /> },
      { to: '/performance', label: 'Performance', icon: <Gauge /> },
      { to: '/sessions', label: 'Sessions', icon: <Users /> },
      { to: '/blocking', label: 'Blocking', icon: <Lock /> },
      { to: '/connections', label: 'Connections', icon: <Cable /> },
    ],
  },
  {
    label: 'Investigate',
    items: [
      { to: '/optimize', label: 'Optimize', icon: <Wand /> },
      { to: '/explorer', label: 'Explorer', icon: <FolderTree /> },
      { to: '/sql', label: 'SQL Editor', icon: <SquareTerminal />, perm: 'workspace.sql' },
    ],
  },
  {
    label: 'Respond',
    items: [{ to: '/incidents', label: 'Incidents', icon: <TriangleAlert /> }],
  },
]
const SYSTEM: { label: string; items: NavEntry[] } = {
  label: 'System',
  items: [
    { to: '/settings', label: 'Settings', icon: <Settings />, perm: 'targets.manage' },
    { to: '/account', label: 'Account', icon: <CircleUser /> },
  ],
}

/** The menu group and entry of a path, for breadcrumbs. */
function placeOf(path: string): { group: string; item: NavEntry } | null {
  for (const g of [...NAV, SYSTEM]) {
    for (const it of g.items) if (path === it.to || path.startsWith(`${it.to}/`)) return { group: g.label, item: it }
  }
  return null
}

function NavItem({
  to,
  icon,
  children,
  badge,
  end,
  onNavigate,
  tip,
}: {
  to: string
  icon: ReactNode
  children: ReactNode
  badge?: ReactNode
  end?: boolean
  onNavigate?: () => void
  /** Tooltip, for the collapsed sidebar where only the icon shows. */
  tip?: string
}) {
  return (
    <NavLink to={to} end={end} className="nav-item" onClick={onNavigate} title={tip}>
      <span aria-hidden className="shrink-0 [&>svg]:stroke-[1.75]">{icon}</span>
      <span className="nav-label min-w-0 flex-1 truncate">{children}</span>
      {badge}
    </NavLink>
  )
}

const OPEN_KEY = 'locklens-nav-closed'
const COLLAPSED_KEY = 'locklens-side-collapsed'

const DESKTOP = '(min-width: 1024px)'
const subscribeDesktop = (cb: () => void) => {
  const m = matchMedia(DESKTOP)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
/** True at the width where the sidebar is a column (below it, a drawer). */
function useDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktop, () => matchMedia(DESKTOP).matches, () => true)
}

/** Whether the desktop sidebar shows icons only; remembered across visits. */
function useSideCollapsed(): [boolean, (v: boolean) => void] {
  const [collapsed, set] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const update = (v: boolean) => {
    set(v)
    try {
      localStorage.setItem(COLLAPSED_KEY, v ? '1' : '0')
    } catch {
      // storage unavailable
    }
  }
  return [collapsed, update]
}

/** Menu groups: a "+" that turns into "×" while the group is open. */
function NavGroup({ label, children, defaultOpen = true, collapsed = false }: { label: string; children: ReactNode; defaultOpen?: boolean; collapsed?: boolean }) {
  const [open, setOpen] = useState(() => {
    try {
      return !(JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]') as string[]).includes(label)
    } catch {
      return defaultOpen
    }
  })
  const toggle = () =>
    setOpen((o) => {
      try {
        const closed = new Set(JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]') as string[])
        if (o) closed.add(label)
        else closed.delete(label)
        localStorage.setItem(OPEN_KEY, JSON.stringify([...closed]))
      } catch {
        // storage unavailable
      }
      return !o
    })
  // Collapsed, the sidebar shows every item (icons only) under a thin rule.
  if (collapsed)
    return (
      <div role="group" aria-label={label} className="nav-group space-y-0.5">
        <div aria-hidden className="nav-rule" />
        {children}
      </div>
    )
  return (
    <div className={cx('nav-group', open && 'open')}>
      <button type="button" className="nav-title" aria-expanded={open} onClick={toggle}>
        {label}
      </button>
      {open && <div className="mt-0.5 space-y-0.5">{children}</div>}
    </div>
  )
}

function statusRows(s: SystemResponse | undefined): { label: string; ok: boolean; detail: string }[] {
  if (!s) return []
  const unreachable = s.targets.by_state.unreachable ?? 0
  const degraded = s.targets.by_state.degraded ?? 0
  return [
    { label: 'Monitoring', ok: unreachable === 0, detail: unreachable ? `${unreachable} unreachable` : degraded ? `${degraded} degraded` : 'Healthy' },
    { label: 'Collectors', ok: s.collectors.failing === 0, detail: s.collectors.failing ? `${s.collectors.failing} failing` : 'Healthy' },
    { label: 'Alerts', ok: s.incidents.open === 0, detail: s.incidents.open ? `${s.incidents.open} open` : 'Healthy' },
    { label: 'Storage', ok: s.store.reachable && s.writer.dropped_batches === 0, detail: !s.store.reachable ? 'Unreachable' : s.writer.dropped_batches ? `${s.writer.dropped_batches} dropped` : 'Healthy' },
  ]
}

function SystemStatus({ compact = false }: { compact?: boolean }) {
  const q = useSystem()
  const [open, setOpen] = useState(false)
  const rows = statusRows(q.data).filter((r) => r.label !== 'Alerts')
  const problems = rows.filter((r) => !r.ok)
  const summary = !q.data ? 'Checking status…' : problems.length === 0 ? 'All systems operational' : problems.map((p) => `${p.label}: ${p.detail}`).join(' · ')
  if (compact)
    return (
      <section aria-label="System status" className="flex justify-center py-1.5" title={summary}>
        <span aria-hidden className={cx('dot', !q.data ? '' : problems.length ? 'dot-warning' : 'dot-good')} />
        <span className="sr-only">{summary}</span>
      </section>
    )
  return (
    <section aria-label="System status">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-full px-3 py-1.5 text-left text-[12.5px] text-ink-2 hover:bg-ctl-hover">
        <span aria-hidden className={cx('dot', !q.data ? '' : problems.length ? 'dot-warning' : 'dot-good')} />
        <span className="min-w-0 flex-1 truncate">{summary}</span>
        <ChevronDown aria-hidden className={cx('h-3.5 w-3.5 shrink-0 transition-transform duration-300', open && 'rotate-180')} />
      </button>
      {open && (
        <ul className="mt-1 space-y-1 px-3 pb-1">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center justify-between gap-2 text-[12px]">
              <span className="flex items-center gap-2 text-ink-2">
                <span aria-hidden className={cx('dot', r.ok ? 'dot-good' : 'dot-critical')} />
                {r.label}
              </span>
              <span className={cx('font-mono text-[11px]', r.ok ? 'text-muted' : 'text-crit')}>{r.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const MODE_ICON: Record<ThemeMode, ReactNode> = { system: <Monitor />, light: <Sun />, dark: <Moon /> }
const MODE_LABEL: Record<ThemeMode, string> = { system: 'Follow the system', light: 'Light', dark: 'Dark' }

/** System / light / dark, with a blue knob under the selected one. */
function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useThemeMode()
  if (compact) {
    const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length] ?? 'system'
    const label = `Theme: ${MODE_LABEL[mode]}. Switch to ${MODE_LABEL[next]}`
    return (
      <div className="flex justify-center">
        <button type="button" className="btn ghost icon" aria-label={label} title={label} onClick={(e) => setMode(next, e)}>
          {MODE_ICON[mode]}
        </button>
      </div>
    )
  }
  return (
    <div role="radiogroup" aria-label="Theme" className="theme-switch" style={{ '--i': MODES.indexOf(mode) } as CSSProperties}>
      <span aria-hidden className="ts-thumb" />
      {MODES.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} aria-label={MODE_LABEL[m]} title={MODE_LABEL[m]} onClick={(e) => setMode(m, e)}>
          {MODE_ICON[m]}
        </button>
      ))}
    </div>
  )
}

function useClickAway(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: globalThis.MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [ref, open, close])
}

function Notifications() {
  const q = useIncidents({ state: 'open' })
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickAway(ref, open, () => setOpen(false))
  const items = q.data?.incidents ?? []
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={`Notifications: ${items.length} open incident(s)`} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn ghost icon relative">
        <Bell aria-hidden className="!h-[18px] !w-[18px] stroke-[1.75]" />
        {items.length > 0 && <span className="count absolute -top-1 -right-1 bg-crit-mark font-semibold text-white">{items.length}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Open incidents" className="pop absolute right-0 z-40 mt-2 w-96 max-w-[calc(100vw-1.5rem)] animate-[fadeUp_.3s_var(--ease)] p-2">
          <p className="label-k px-3 py-1.5">Open incidents</p>
          {items.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted">Nothing open. All quiet.</p>
          ) : (
            <ul>
              {items.slice(0, 8).map((i) => (
                <li key={i.id}>
                  <Link to={`/incidents/${i.id}`} onClick={() => setOpen(false)} className="flex items-start gap-2 px-3 py-2 text-sm text-ink hover:bg-ctl-hover">
                    <SeverityBadge severity={i.severity} />
                    <span className="min-w-0">
                      <span className="block truncate">{i.title}</span>
                      <span className="font-mono text-[11px] text-muted">{i.target_name}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/incidents" onClick={() => setOpen(false)} className="mt-1 block border-t border-line px-3 pt-2 pb-1 text-sm font-bold text-ink hover:underline hover:decoration-action">
            View all incidents →
          </Link>
        </div>
      )}
    </div>
  )
}

function UserMenu() {
  const { session, logout } = useAuth()
  const can = useCan()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickAway(ref, open, () => setOpen(false))
  const name = session?.username ?? ''
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex items-center gap-2.5 rounded-full py-1 pr-2 pl-1 hover:bg-ctl-hover">
        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-mono text-[12px] font-semibold text-page">
          {name.slice(0, 2).toUpperCase()}
        </span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-sm font-bold text-ink">{name}</span>
          <span className="block font-mono text-[11px] text-muted">{session ? ROLE_LABEL[session.role] : ''}</span>
        </span>
        <ChevronDown aria-hidden className="hidden h-4 w-4 text-muted xl:block" />
        <span className="sr-only">Account menu</span>
      </button>
      {open && (
        <div role="menu" className="pop absolute right-0 z-40 mt-2 w-56 animate-[fadeUp_.3s_var(--ease)] p-1.5">
          <Link role="menuitem" to="/account" onClick={() => setOpen(false)} className="menu-item">
            <CircleUser aria-hidden /> Account
          </Link>
          {can('targets.manage') && (
            <Link role="menuitem" to="/settings" onClick={() => setOpen(false)} className="menu-item">
              <Settings aria-hidden /> Settings
            </Link>
          )}
          <button type="button" role="menuitem" onClick={() => void logout()} className="menu-item text-crit">
            <LogOut aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  )
}

function LiveSwitch() {
  const { live, setLive } = useScope()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={live}
      onClick={() => setLive(!live)}
      title={live ? 'Pages refresh after every collection. Click to pause.' : 'Paused: nothing refreshes. Click to resume.'}
      className="chip h-9 px-3.5"
    >
      <span aria-hidden className={cx('dot', live ? 'bg-white motion-safe:animate-pulse' : '')} />
      {live ? 'LIVE' : 'PAUSED'}
    </button>
  )
}

const envLabel = (e: string) => (e ? e.charAt(0).toUpperCase() + e.slice(1) : 'All environments')

/** Switching the environment is a change of space: the warp scene, then a reload. */
function EnvironmentSelect({ environments, className }: { environments: string[]; className?: string }) {
  const { env } = useScope()
  const change = (next: string) => {
    if (next === env) return
    warpTo(location.pathname + location.search, env || 'all', next || 'all', () => persistEnv(next))
  }
  return (
    <label className={cx('gsearch h-9 shrink-0 text-sm font-bold text-ink', className)}>
      <span aria-hidden className={cx('dot', env ? 'dot-good' : '')} />
      <span className="sr-only">Environment</span>
      <select value={env} onChange={(e) => change(e.target.value)} className="min-w-0 cursor-pointer bg-transparent pr-1 font-mono text-[12px] font-medium text-ink uppercase outline-none">
        <option value="">All environments</option>
        {environments.map((e) => (
          <option key={e} value={e}>
            {envLabel(e)}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Shell() {
  const { env } = useScope()
  const can = useCan()
  useEventStream(true)
  const fleet = useFleet()
  const incidents = useIncidents({ state: 'open' })
  const location = useLocation()
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const [palette, setPalette] = useState(false)
  const menuOpen = menuPath === location.pathname
  const environments = useMemo(() => [...new Set((fleet.data?.targets ?? []).map((t) => t.target.environment || 'default'))].sort(), [fleet.data])
  const openCount = incidents.data?.total ?? 0
  const closeMenu = () => setMenuPath(null)
  const [collapsedPref, setCollapsed] = useSideCollapsed()
  // Only the desktop column collapses; the mobile drawer always shows labels.
  const collapsed = useDesktop() && collapsedPref

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const entry = (it: NavEntry) =>
    it.perm && !can(it.perm) ? null : (
      <NavItem
        key={it.to}
        to={it.to}
        icon={it.icon}
        onNavigate={closeMenu}
        tip={collapsed ? it.label : undefined}
        badge={it.to === '/incidents' && openCount > 0 ? <span className="count">{openCount}</span> : undefined}
      >
        {it.label}
      </NavItem>
    )

  return (
    <div className={cx('app', collapsed && 'side-collapsed')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-2 focus:rounded-full focus:bg-action focus:px-4 focus:py-2 focus:font-bold focus:text-white">
        Skip to content
      </a>
      <aside className={cx('side', menuOpen && 'open')} aria-label="Sidebar">
        <div className="flex items-center">
          <Link to="/" className="brand min-w-0 flex-1" onClick={closeMenu}>
            <span className="logo" aria-hidden>
              <ScanSearch className="h-[19px] w-[19px]" strokeWidth={2.2} />
            </span>
            <span className="brand-text min-w-0">
              <span className="brand-name block">LockLens</span>
              <span className="brand-sub block truncate">{env ? `env · ${env}` : 'postgres · observe-only'}</span>
            </span>
          </Link>
          <button type="button" className="btn ghost icon mr-2 lg:hidden" aria-label="Close menu" onClick={closeMenu}>
            <X aria-hidden />
          </button>
        </div>
        <button
          type="button"
          className="side-toggle"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
        </button>
        <nav aria-label="Main" className="min-h-0 flex-1 space-y-3 overflow-y-auto border-t border-line-strong px-3 py-4">
          {NAV.map((g) => (
            <NavGroup key={g.label} label={g.label} collapsed={collapsed}>
              {g.items.map(entry)}
            </NavGroup>
          ))}
        </nav>
        <div className="space-y-2 border-t border-line-strong px-3 py-3">
          <div className="space-y-0.5">{SYSTEM.items.filter((it) => it.to === '/settings').map(entry)}</div>
          <SystemStatus compact={collapsed} />
          {collapsed ? (
            <ThemeSwitch compact />
          ) : (
            <div className="flex items-center justify-between gap-2 px-3">
              <span className="label-k flex items-center gap-2">
                <span aria-hidden className="dot bg-action" />
                Theme
              </span>
              <ThemeSwitch />
            </div>
          )}
        </div>
      </aside>
      {menuOpen && <div className="scrim fixed inset-0 z-[29] lg:hidden" onClick={closeMenu} />}
      <div className="main-col">
        <header className="top">
          <button type="button" className="btn ghost icon lg:hidden" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuPath(menuOpen ? null : location.pathname)}>
            <Menu aria-hidden />
          </button>
          <EnvironmentSelect environments={environments} className="hidden md:flex" />
          <button type="button" onClick={() => setPalette(true)} className="gsearch h-9 min-w-0 flex-1 text-left text-sm md:max-w-xs xl:max-w-sm">
            <Search aria-hidden className="h-4 w-4 shrink-0" />
            <span className="truncate">Go to a page, database, query…</span>
            <kbd className="ml-auto hidden rounded-full border border-line-strong px-2 text-[11px] text-ink-2 sm:inline">⌘K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1.5 lg:gap-2">
            <div className="hidden 2xl:flex">
              <TimeRangePicker />
            </div>
            <div className="hidden md:flex 2xl:hidden">
              <TimeRangePicker compact />
            </div>
            <LiveSwitch />
            <Notifications />
            <UserMenu />
          </div>
        </header>
        <div className="flex gap-2 border-b border-line-strong bg-surface px-3 py-2 md:hidden">
          <EnvironmentSelect environments={environments} className="min-w-0 flex-1" />
          <TimeRangePicker compact />
        </div>
        <main id="main" key={location.pathname.split('/')[1]} className="main page-enter">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  )
}

/** Heading of a page section inside a layout that already has the page title: "01/ Title". */
export function SectionHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 flex-1">
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** The head of a page: breadcrumbs, a Display title with a blue caret, the lead, and actions. */
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  const { pathname } = useLocation()
  const place = placeOf(pathname)
  const deeper = place && pathname !== place.item.to
  return (
    <div className="page-head mb-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid min-w-0 flex-1 gap-1">
          {place && (
            <nav aria-label="Breadcrumb" className="crumbs">
              <span>{place.group}</span>
              <span aria-hidden>›</span>
              {deeper ? <Link to={place.item.to}>{place.item.label}</Link> : <span aria-current="page">{place.item.label}</span>}
            </nav>
          )}
          <h1>{title}</h1>
          {subtitle && <div className="lead text-sm">{subtitle}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
