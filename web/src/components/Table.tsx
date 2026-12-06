import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button, cx } from './ui'

/** A column header. It is positioned so visually hidden labels stay inside the table's scroll area. */
export function Th({ children, align = 'left', sortKey, sort, order, onSort, className }: {
  children: ReactNode
  align?: 'left' | 'right'
  sortKey?: string
  sort?: string
  order?: 'asc' | 'desc'
  onSort?: (key: string) => void
  className?: string
}) {
  const active = sortKey && sort === sortKey
  return (
    <th scope="col" aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : undefined} className={cx('relative', align === 'right' && 'num', className)}>
      {sortKey && onSort ? (
        <button type="button" onClick={() => onSort(sortKey)} className={cx('inline-flex items-center gap-1 uppercase hover:text-ink', active && 'font-semibold text-ink')}>
          {children}
          {active && (order === 'asc' ? <ArrowUp aria-hidden className="h-3 w-3" /> : <ArrowDown aria-hidden className="h-3 w-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  )
}

/** Tables: mono column titles that stick, lines between rows, a wash on hover (styles.css: .tbl). */
export const tableCls = 'tbl'
export const trCls = ''
export const tdCls = ''
export const tdNum = 'num whitespace-nowrap'

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  return (
    <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2.5 font-mono text-[11px] text-muted">
      <span className="num">
        {from}–{Math.min(total, page * pageSize)} of {total.toLocaleString('en-US')}
      </span>
      <div className="flex items-center gap-1">
        <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span className="num px-2">
          {page} / {pages}
        </span>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  )
}
