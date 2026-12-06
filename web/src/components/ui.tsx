import { useEffect, useId, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import type { Severity, TargetState } from '../api/types'

// Shared building blocks in the LockLens style (see styles.css): square
// panels with "+" corner marks, pill buttons, blue for what is on, a 7px dot
// and a word for every status.

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ')
}

export function Card({ title, subtitle, actions, children, className, pad = true }: {
  title?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  pad?: boolean
}) {
  const id = useId()
  const head = Boolean(title || actions)
  return (
    <section aria-labelledby={title ? id : undefined} className={cx('card', className)}>
      {head && (
        <header className="card-head">
          <div className="min-w-0">
            {title && <h2 id={id}>{title}</h2>}
            {subtitle && <p className="sub">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{actions}</div>}
        </header>
      )}
      <div className={pad ? cx('card-body', !head && 'first') : undefined}>{children}</div>
    </section>
  )
}

/** "01/ Label": a numbered section title inside a page. */
export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="section-title">
      {children}
    </h2>
  )
}

/** A strip of tiles split by lines (Stat and KpiCard render as tiles). */
export function Tiles({ cols, children, className, label }: { cols: number; children: ReactNode; className?: string; label?: string }) {
  return (
    <div role={label ? 'group' : undefined} aria-label={label} className={cx('tiles', className)}>
      <div className="tiles-grid" style={{ '--cols': cols } as CSSProperties}>
        {children}
      </div>
    </div>
  )
}

const toneText = { good: 'text-good', warn: 'text-warn', crit: 'text-crit' }

/** A KPI tile: a mono label, a large value, and context. Unknown values say so. */
export function Stat({ label, value, sub, tone, icon }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'warn' | 'crit'; icon?: ReactNode }) {
  return (
    <div className="tile">
      <div className="k flex items-center gap-1.5">
        {icon && <span aria-hidden className="shrink-0 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
        <span className="truncate">{label}</span>
      </div>
      <div className={cx('v truncate', tone ? toneText[tone] : 'text-ink')}>{value}</div>
      {sub && <div className="s truncate">{sub}</div>}
    </div>
  )
}

const TILE = {
  blue: 'running',
  violet: 'running',
  amber: 'warning',
  green: 'good',
  red: 'critical',
} as const

/**
 * Trend label: the change from the start of the range. `upIsGood` decides
 * the color (neutral when a direction is neither good nor bad); the arrow
 * and the number carry the meaning without color.
 */
export function Delta({ from, to, upIsGood }: { from: number | null | undefined; to: number | null | undefined; upIsGood?: boolean }) {
  if (from == null || to == null || !Number.isFinite(from) || !Number.isFinite(to)) return null
  const flat = <span className="rounded-full bg-surface-3 px-2 py-0.5 font-mono text-[11px] font-medium text-ink-2">0%</span>
  if (from === 0 && to === 0) return flat
  if (from === 0) return null
  const pctChange = ((to - from) / Math.abs(from)) * 100
  if (Math.abs(pctChange) < 0.5) return flat
  const up = pctChange > 0
  const tone = upIsGood === undefined ? 'bg-surface-3 text-ink-2' : up === upIsGood ? 'bg-good-soft text-good' : 'bg-crit-soft text-crit'
  return (
    <span title="Change since the start of the time range" className={cx('inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium', tone)}>
      <span aria-hidden>{up ? '↑' : '↓'}</span>
      <span className="sr-only">{up ? 'up' : 'down'}</span>
      {Math.abs(pctChange) >= 100 ? Math.round(Math.abs(pctChange)) : Math.abs(pctChange).toFixed(Math.abs(pctChange) < 10 ? 1 : 0)}%
    </span>
  )
}

/** KPI tile with a status dot, a large value, a trend, and context. */
export function KpiCard({ icon, tone, label, value, unit, delta, sub, to }: {
  icon: ReactNode
  tone: keyof typeof TILE
  label: string
  value: ReactNode
  unit?: string
  delta?: ReactNode
  sub?: ReactNode
  /** Makes the whole tile a link to the detail page. */
  to?: string
}) {
  const body = (
    <>
      <div className="k flex min-w-0 items-center gap-2">
        <span aria-hidden className={cx('dot', `dot-${TILE[tone]}`)} />
        {label}
        <span aria-hidden className="ml-auto shrink-0 text-muted [&>svg]:h-4 [&>svg]:w-4 [&>svg]:stroke-[1.75]">{icon}</span>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="v text-ink">
          {value}
          {unit && <span className="ml-1 text-lg font-bold">{unit}</span>}
        </span>
        {delta}
      </div>
      {sub && <div className="s">{sub}</div>}
    </>
  )
  return to ? (
    <Link to={to} className="tile">
      {body}
    </Link>
  ) : (
    <div className="tile">{body}</div>
  )
}

/** Choice chips inside cards (Total time / Calls / …); the selected one is blue. */
export function Pills<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="tabs sm">
      {items.map((it) => (
        <button key={it.value} type="button" role="radio" aria-checked={value === it.value} onClick={() => onChange(it.value)}>
          {it.label}
        </button>
      ))}
    </div>
  )
}

/** A horizontal bar showing part of a whole (e.g. connections used / max). */
export function Meter({ value, max, tone }: { value: number | null | undefined; max: number | null | undefined; tone?: 'good' | 'warn' | 'crit' }) {
  const ratio = value != null && max ? Math.min(1, value / max) : null
  const color = tone === 'crit' ? 'var(--critical)' : tone === 'warn' ? 'var(--warning)' : 'var(--accent)'
  return (
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3" role="presentation">
      {ratio !== null && <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: color }} />}
    </div>
  )
}

export function Button({ variant = 'default', size = 'md', busy, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'danger' | 'ghost'
  size?: 'sm' | 'md'
  busy?: boolean
}) {
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || rest.disabled}
      className={cx('btn', variant !== 'default' && variant, size === 'sm' && 'sm', className)}
    >
      {busy && <span aria-hidden className="spinner !h-3.5 !w-3.5" />}
      {children}
    </button>
  )
}

/** Badge tones, written as the guide's levels. */
const BADGE = { muted: '', good: 'good', warn: 'warning', serious: 'serious', crit: 'critical', accent: 'accent', running: 'running' } as const

/** A status label: a 7px dot and a word. `plain` drops the dot (for counts and names). */
export function Badge({ children, tone = 'muted', title, plain }: { children: ReactNode; tone?: keyof typeof BADGE; title?: string; plain?: boolean }) {
  return (
    <span title={title} className={cx('badge', BADGE[tone], plain && 'plain')}>
      {children}
    </span>
  )
}

/** A mono capital label (kinds, types, flags). */
export function Tag({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="tag">
      {children}
    </span>
  )
}

const stateTone: Record<TargetState, keyof typeof BADGE> = { healthy: 'good', degraded: 'warn', unreachable: 'crit', pending: 'running', disabled: 'muted' }

export function StateBadge({ state }: { state: TargetState }) {
  return <Badge tone={stateTone[state]}>{state}</Badge>
}

const stateColor: Record<TargetState, string> = { healthy: 'var(--good)', degraded: 'var(--warning)', unreachable: 'var(--critical)', pending: 'var(--running)', disabled: 'var(--waiting)' }

export function StateDot({ state }: { state: TargetState }) {
  return <span aria-label={state} role="img" className="dot" style={{ background: stateColor[state] }} />
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const tone = severity === 'critical' ? 'crit' : severity === 'warning' ? 'warn' : 'running'
  return <Badge tone={tone}>{severity}</Badge>
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2.5 py-6 text-sm text-muted">
      <span aria-hidden className="spinner" />
      {label}…
    </div>
  )
}

export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-line-strong px-4 py-8 text-center">
      {icon && <div className="mb-2 text-muted [&>svg]:stroke-[1.75]">{icon}</div>}
      <p className="font-display text-[15px] font-bold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-xs text-muted">{children}</div>}
    </div>
  )
}

export function ErrorBox({ error, title = 'Something went wrong' }: { error: unknown; title?: string }) {
  const msg = error instanceof Error ? error.message : String(error)
  const rid = error instanceof ApiError && error.requestId ? error.requestId : ''
  return (
    <div role="alert" className="border border-crit-mark/50 bg-crit-soft px-3.5 py-2.5 text-sm">
      <p className="flex items-center gap-2 font-semibold text-crit">
        <span aria-hidden className="dot bg-crit-mark" />
        {title}
      </p>
      <p className="mt-0.5 text-ink-2">{msg}</p>
      {rid && <p className="mt-1 font-mono text-[11px] text-muted">Request ID {rid}</p>}
    </div>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'crit'; children: ReactNode }) {
  const t = { info: 'border-line-strong bg-surface', warn: 'border-warn-mark/60 bg-warn-soft', crit: 'border-crit-mark/60 bg-crit-soft' }[tone]
  const dot = { info: 'bg-running-mark', warn: 'bg-warn-mark', crit: 'bg-crit-mark' }[tone]
  return (
    <div className={cx('flex gap-2.5 border px-3.5 py-2.5 text-sm text-ink-2', t)}>
      <span aria-hidden className={cx('dot mt-[7px]', dot)} />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** Renders loading and error states of a query, then its data. */
export function Load<T>({ q, children, label }: { q: UseQueryResult<T>; children: (d: T) => ReactNode; label?: string }) {
  if (q.data !== undefined) return <>{children(q.data)}</>
  if (q.error) return <ErrorBox error={q.error} title="Could not load data" />
  return <Spinner label={label} />
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="tabs">
      {items.map((it) => (
        <button key={it.value} role="tab" type="button" aria-selected={value === it.value} onClick={() => onChange(it.value)}>
          {it.label}
          {it.count !== undefined && <span className="tab-count">{it.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="tabs sm">
      {items.map((it) => (
        <button key={it.value} type="button" role="radio" aria-checked={value === it.value} onClick={() => onChange(it.value)}>
          {it.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-crit">{error}</span>}
    </label>
  )
}

/** Text inputs and textareas: field background, 4px corners, a blue focus halo. */
export const inputCls = 'field'
/** A select sized to its content (inputCls is full width). */
export const selectCls = 'field fit'

/** Right-side panel for details; Escape closes it and focus returns. */
export function Drawer({ open, title, onClose, children }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="scrim fixed inset-0 z-40 flex justify-end" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Details'}
        onClick={(e) => e.stopPropagation()}
        className="pop flex h-full w-full max-w-xl animate-[fadeUp_.35s_var(--ease)] flex-col border-y-0 border-r-0 outline-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line-strong px-5 py-3.5">
          <h2 className="min-w-0 truncate text-[16px] font-bold">{title}</h2>
          <Button variant="ghost" size="sm" className="icon" onClick={onClose} aria-label="Close">
            <X aria-hidden />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({ open, title, children, confirmLabel, danger, onConfirm, onCancel, busy }: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])
  if (!open) return null
  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center p-4">
      <div role="alertdialog" aria-modal="true" aria-label={title} className="pop relative w-full max-w-md animate-[fadeUp_.35s_var(--ease)] p-6">
        <h2 className="text-[18px] font-extrabold tracking-tight">{title}</h2>
        <div className="mt-2 text-sm text-ink-2">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm} autoFocus>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function KeyValue({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-sm">
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="label-k pt-[3px]">{k}</dt>
          <dd className="min-w-0 break-words text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
