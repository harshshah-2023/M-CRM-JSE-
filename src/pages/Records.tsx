import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DateInput, Link } from '@/components/fields'
import { STATUS } from '@/components/status'
import { findEmails } from '@/lib/extract'
import { followUpState, formatDate, statusPatch } from '@/lib/format'
import type { RecordInput, RecordSummary } from '../../shared/types.ts'

type Filter = 'applied' | 'not_applied' | 'got_call' | 'interview' | 'rejected' | 'follow_up_required' | 'upcoming' | 'overdue'
const FILTERS: [Filter, string][] = [
  ['applied', 'Applied'], ['not_applied', 'Not applied'], ['got_call', 'Got call'], ['interview', 'Interview'],
  ['rejected', 'Rejected'], ['follow_up_required', 'Follow-up'], ['upcoming', 'Upcoming'], ['overdue', 'Overdue'],
]
/** Turning one on turns the other off, since together they can match nothing. */
const OPPOSITE: Partial<Record<Filter, Filter>> = {
  applied: 'not_applied', not_applied: 'applied', upcoming: 'overdue', overdue: 'upcoming',
}
type SortKey = 'created_at' | 'follow_up_date'
export interface View { search: string; filters: Filter[]; sort: SortKey; descending: boolean }
export const DEFAULT_VIEW: View = { search: '', filters: [], sort: 'created_at', descending: true }

function matches(r: RecordSummary, f: Filter) {
  if (f === 'not_applied') return !r.applied
  if (f === 'overdue') return followUpState(r) === 'overdue'
  if (f === 'upcoming') return ['today', 'upcoming'].includes(followUpState(r) ?? '')
  return r[f]
}

const BATCH = 200

export interface RowActions {
  onOpen: (id: string, edit?: boolean) => void
  onPatch: (id: string, patch: RecordInput) => void
  onDelete: (...records: RecordSummary[]) => void
}

export function Records({ records, view, onView, onAdd, ...actions }: RowActions & {
  records: RecordSummary[]; view: View; onView: (v: View) => void; onAdd: () => void
}) {
  const search = useDeferredValue(view.search)
  const [limit, setLimit] = useState(BATCH)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const onSelect = useCallback((id: string, on: boolean) => setSelectedIds((old) => {
    const next = new Set(old)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }), [])

  const rows = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    const found = records.filter((r) => {
      if (!view.filters.every((f) => matches(r, f))) return false
      if (!words.length) return true
      const text = [r.company_name, r.job_role, r.notes, ...r.contacts.flatMap((c) => [c.name, c.email])].join('\n').toLowerCase()
      return words.every((w) => text.includes(w))
    })
    const sign = view.descending ? -1 : 1
    return found.sort((a, b) => {
      const x = a[view.sort], y = b[view.sort]
      if (x === y) return 0
      if (!x || !y) return x ? -1 : 1 // No date always goes last.
      return x < y ? -sign : sign
    })
  }, [records, search, view.filters, view.sort, view.descending])

  // Only rows that match the filters count, so an action never touches a hidden record.
  const selected = rows.filter((r) => selectedIds.has(r.id))
  const overdue = useMemo(() => records.filter((r) => followUpState(r) === 'overdue').length, [records])
  const toggle = (f: Filter) => {
    const filters = view.filters.includes(f)
      ? view.filters.filter((x) => x !== f)
      : [...view.filters.filter((x) => x !== OPPOSITE[f]), f]
    onView({ ...view, filters })
  }
  const sortHeader = (key: SortKey, label: string) => {
    const active = view.sort === key
    const Arrow = view.descending ? ArrowDownIcon : ArrowUpIcon
    return (
      <th className={th} aria-sort={active ? (view.descending ? 'descending' : 'ascending') : 'none'}>
        <button
          className="flex items-center gap-0.5 text-left hover:text-foreground"
          onClick={() => onView({ ...view, sort: key, descending: active ? !view.descending : key === 'created_at' })}
        >{label}<Arrow className={cn('size-3 shrink-0', !active && 'opacity-0')} /></button>
      </th>
    )
  }

  if (!records.length) {
    return (
      <div className="flex h-full flex-col items-start justify-center gap-3 px-8 sm:items-center">
        <h1 className="text-base font-semibold">No records yet</h1>
        <p className="text-muted-foreground">Paste your first opportunity and it will show up here as a row.</p>
        <Button size="sm" onClick={onAdd}>Add entry</Button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-5 py-2.5">
        <h1 className="sr-only">All records</h1>
        <div className="relative w-full sm:w-72">
          <SearchIcon className="absolute top-2 left-2 size-4 text-muted-foreground" />
          <Input
            type="search" aria-label="Search records" className="h-8 pr-2 pl-8" placeholder="Search records"
            value={view.search} onChange={(e) => onView({ ...view, search: e.target.value })}
          />
        </div>
        <div role="group" aria-label="Filters" className="flex flex-wrap gap-1">
          {FILTERS.map(([f, label]) => (
            <button
              key={f} aria-pressed={view.filters.includes(f)} onClick={() => toggle(f)}
              className="rounded-md border px-2 py-1 text-xs text-muted-foreground hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >{label}{f === 'overdue' && overdue > 0 && ` (${overdue})`}</button>
          ))}
        </div>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums" role="status">
          {rows.length === records.length ? `${records.length} ${records.length === 1 ? 'record' : 'records'}` : `${rows.length} of ${records.length} records`}
        </span>
      </header>

      {selected.length > 0 && (
        <div role="group" aria-label="Selected records" className="flex flex-wrap items-center gap-2 border-b bg-accent px-5 py-1.5">
          <span className="font-medium tabular-nums" role="status">{selected.length} selected</span>
          <Button
            size="xs" variant="outline" disabled={selected.every((r) => r.applied)}
            onClick={() => selected.filter((r) => !r.applied).forEach((r) => actions.onPatch(r.id, statusPatch(r, 'applied', true)))}
          >Mark applied</Button>
          <Button size="xs" variant="outline" className="text-destructive" onClick={() => actions.onDelete(...selected)}>Delete</Button>
          <Button size="xs" variant="ghost" onClick={() => setSelectedIds(new Set())}>Clear selection</Button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">No records match this search and filters.</p>
          <Button size="sm" variant="outline" onClick={() => onView({ ...view, search: '', filters: [] })}>Show all records</Button>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto" tabIndex={0} role="region" aria-label="Records table">
          {/* Fixed layout: columns without a width share what is left, so the table always fits the window. */}
          <table className="w-full min-w-[930px] table-fixed border-separate border-spacing-0 text-xs">
            <colgroup>
              <col className="w-8" /><col className="w-9" /><col /><col /><col className="w-18" /><col /><col />
              <col className="w-22" />{STATUS.map((s) => <col key={s.field} className="w-13" />)}
              <col className="w-28" /><col className="w-11" /><col /><col className="w-15" />
            </colgroup>
            <thead>
              <tr>
                <th className={cn(th, 'text-center')}>
                  <input
                    type="checkbox" aria-label="Select all records shown" className="align-middle"
                    checked={selected.length === rows.length}
                    ref={(el) => { if (el) el.indeterminate = selected.length > 0 && selected.length < rows.length }}
                    onChange={(e) => setSelectedIds(new Set(e.target.checked ? rows.map((r) => r.id) : []))}
                  />
                </th>
                <th className={th} title="Serial number">S.No</th>
                <th className={cn(th, 'left-0 z-30 border-r')}>Company name</th>
                <th className={th}>Job role</th>
                <th className={th} title="Experience required">Exp. required</th>
                <th className={th}>Location</th>
                <th className={th}>Recruiter email</th>
                {sortHeader('created_at', 'Entry date')}
                {STATUS.map((s) => <th key={s.field} className={cn(th, 'px-0 text-center')}>{s.label}</th>)}
                {sortHeader('follow_up_date', 'Follow-up date')}
                <th className={th}>JD link</th>
                <th className={th}>Notes</th>
                <th className={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((r, i) => (
                <Row key={r.id} record={r} serial={i + 1} selected={selectedIds.has(r.id)} onSelect={onSelect} {...actions} />
              ))}
            </tbody>
          </table>
          {rows.length > limit && (
            <div className="sticky left-0 p-3 text-center">
              <Button size="sm" variant="outline" onClick={() => setLimit(limit + BATCH * 5)}>
                Show more ({rows.length - limit} not shown)
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const th = 'sticky top-0 z-20 border-b bg-sidebar px-1.5 py-2 text-left align-bottom text-[11px] leading-tight font-medium text-muted-foreground'
const td = 'h-9 truncate border-b px-1.5 py-1'

const Row = memo(function Row({ record: r, serial, selected, onSelect, onOpen, onPatch, onDelete }: RowActions & {
  record: RecordSummary; serial: number; selected: boolean; onSelect: (id: string, on: boolean) => void
}) {
  const due = followUpState(r)
  const emails = r.contacts.flatMap((c) => findEmails(c.email))
  const jd = r.jd_url || r.linkedin_url
  // A follow-up that has come due stands out over the gray of an applied row.
  const background = due === 'overdue' || due === 'today' ? 'bg-overdue' : r.applied ? 'bg-applied' : 'bg-background group-hover:bg-muted'
  return (
    <tr
      className={cn('group cursor-pointer', background)} aria-selected={selected}
      onClick={(e) => {
        // Links, checkboxes and dates in the row do their own thing.
        if (!(e.target as Element).closest('a, button, input, label')) onOpen(r.id)
      }}
    >
      <td className={cn(td, 'p-0 text-center', selected && 'shadow-[inset_3px_0_var(--primary)]')}>
        <label className="flex h-9 cursor-pointer items-center justify-center">
          <input type="checkbox" checked={selected} aria-label={`Select ${r.company_name}`} onChange={(e) => onSelect(r.id, e.target.checked)} />
        </label>
      </td>
      <td className={cn(td, 'text-muted-foreground tabular-nums')}>{serial}</td>
      <td className={cn(td, background, 'sticky left-0 z-10 border-r whitespace-normal')}>
        <button
          title={r.company_name} onClick={() => onOpen(r.id)}
          className={cn('line-clamp-2 text-left break-words font-medium hover:underline', r.rejected && 'text-muted-foreground line-through')}
        >{r.company_name}</button>
      </td>
      <td className={cn(td, 'whitespace-normal')} title={r.job_role}><div className="line-clamp-2 break-words">{r.job_role}</div></td>
      <td className={td} title={r.experience}>{r.experience}</td>
      <td className={cn(td, 'whitespace-normal')} title={r.location}><div className="line-clamp-2 break-words">{r.location}</div></td>
      <td className={td} title={emails.join('\n')}>
        {emails[0] && <a href={`mailto:${emails[0]}`} className="text-primary hover:underline">{emails[0]}</a>}
        {emails.length > 1 && <span className="text-muted-foreground"> +{emails.length - 1}</span>}
      </td>
      <td className={cn(td, 'tabular-nums')}>{formatDate(r.created_at)}</td>
      {STATUS.map((s) => (
        <td key={s.field} className={cn(td, 'p-0 text-center', r[s.field] && s.cell)}>
          <label className="flex h-9 cursor-pointer items-center justify-center">
            <input
              type="checkbox" className={s.accent} checked={r[s.field]} aria-label={`${s.label}: ${r.company_name}`}
              onChange={(e) => onPatch(r.id, statusPatch(r, s.field, e.target.checked))}
            />
          </label>
        </td>
      ))}
      <td className={cn(td, 'px-0.5')}>
        <div className="flex flex-col">
          <DateInput
            value={r.follow_up_date} aria-label={`Follow-up date: ${r.company_name}`}
            className={cn('h-7 w-full border-transparent px-1 text-xs tabular-nums hover:border-input', !due && 'text-muted-foreground')}
            onCommit={(date) => onPatch(r.id, date ? { follow_up_date: date, follow_up_required: true } : { follow_up_date: '' })}
          />
          {due === 'overdue' && <span className="px-1 text-[11px] leading-tight font-medium text-destructive">Overdue</span>}
          {due === 'today' && <span className="px-1 text-[11px] leading-tight font-medium text-warning">Follow up today</span>}
        </div>
      </td>
      <td className={td}>{jd && <Link url={jd}>Open</Link>}</td>
      <td className={cn(td, 'text-muted-foreground')} title={r.notes.slice(0, 500)}>{r.notes}</td>
      <td className={cn(td, 'px-0.5')}>
        <Button variant="ghost" size="icon-xs" title="Edit" aria-label={`Edit ${r.company_name}`} onClick={() => onOpen(r.id, true)}><PencilIcon /></Button>
        <Button variant="ghost" size="icon-xs" title="Delete" aria-label={`Delete ${r.company_name}`} onClick={() => onDelete(r)}><Trash2Icon /></Button>
      </td>
    </tr>
  )
})
