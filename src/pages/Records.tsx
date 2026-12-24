import { memo, useDeferredValue, useMemo, useState } from 'react'
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DateInput, Link } from '@/components/fields'
import { STATUS } from '@/components/status'
import { findEmails } from '@/lib/extract'
import { followUpState, formatDate } from '@/lib/format'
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
  onDelete: (record: RecordSummary) => void
}

export function Records({ records, view, onView, onAdd, ...actions }: RowActions & {
  records: RecordSummary[]; view: View; onView: (v: View) => void; onAdd: () => void
}) {
  const search = useDeferredValue(view.search)
  const [limit, setLimit] = useState(BATCH)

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
          className="flex items-center gap-1 hover:text-foreground"
          onClick={() => onView({ ...view, sort: key, descending: active ? !view.descending : key === 'created_at' })}
        >{label}<Arrow className={cn('size-3', !active && 'opacity-0')} /></button>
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

      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">No records match this search and filters.</p>
          <Button size="sm" variant="outline" onClick={() => onView({ ...view, search: '', filters: [] })}>Show all records</Button>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto" tabIndex={0} role="region" aria-label="Records table">
          <table className="w-full border-separate border-spacing-0 text-[13px]">
            <thead>
              <tr>
                <th className={cn(th, 'left-0 z-30 border-r pl-5')}>Company name</th>
                <th className={th}>Job role</th>
                <th className={th}>Location</th>
                <th className={th}>Recruiter email</th>
                {sortHeader('created_at', 'Entry date')}
                {STATUS.map((s) => <th key={s.field} className={cn(th, 'text-center')}>{s.label}</th>)}
                {sortHeader('follow_up_date', 'Follow-up date')}
                <th className={th}>JD link</th>
                <th className={th}>Notes</th>
                <th className={cn(th, 'pr-5')}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((r) => <Row key={r.id} record={r} {...actions} />)}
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

const th = 'sticky top-0 z-20 border-b bg-sidebar px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground'
const td = 'border-b px-2.5 py-1 h-9'

const Row = memo(function Row({ record: r, onOpen, onPatch, onDelete }: RowActions & { record: RecordSummary }) {
  const due = followUpState(r)
  const emails = r.contacts.flatMap((c) => findEmails(c.email))
  const jd = r.jd_url || r.linkedin_url
  const background = due === 'overdue' ? 'bg-overdue' : 'bg-background group-hover:bg-muted'
  return (
    <tr
      className={cn('group cursor-pointer', background)}
      onClick={(e) => {
        // Links, checkboxes and dates in the row do their own thing.
        if (!(e.target as Element).closest('a, button, input, label')) onOpen(r.id)
      }}
    >
      <td className={cn(td, background, 'sticky left-0 z-10 max-w-36 border-r pl-5 sm:max-w-56')}>
        <button
          title={r.company_name} onClick={() => onOpen(r.id)}
          className={cn('block max-w-full truncate text-left font-medium hover:underline', r.rejected && 'text-muted-foreground line-through')}
        >{r.company_name}</button>
      </td>
      <td className={cn(td, 'max-w-52 min-w-32 truncate')} title={r.job_role}>{r.job_role}</td>
      <td className={cn(td, 'max-w-40 truncate')} title={r.location}>{r.location}</td>
      <td className={cn(td, 'max-w-56 truncate')} title={emails.join('\n')}>
        {emails[0] && <a href={`mailto:${emails[0]}`} className="text-primary hover:underline">{emails[0]}</a>}
        {emails.length > 1 && <span className="text-muted-foreground"> +{emails.length - 1}</span>}
      </td>
      <td className={cn(td, 'whitespace-nowrap tabular-nums')}>{formatDate(r.created_at)}</td>
      {STATUS.map((s) => (
        <td key={s.field} className={cn(td, 'p-0 text-center', r[s.field] && s.cell)}>
          <label className="flex h-9 cursor-pointer items-center justify-center">
            <input
              type="checkbox" className={s.accent} checked={r[s.field]} aria-label={`${s.label}: ${r.company_name}`}
              onChange={(e) => onPatch(r.id, { [s.field]: e.target.checked })}
            />
          </label>
        </td>
      ))}
      <td className={cn(td, 'whitespace-nowrap')}>
        <div className="flex items-center gap-1.5">
          <DateInput
            value={r.follow_up_date} aria-label={`Follow-up date: ${r.company_name}`}
            className={cn('h-7 w-31 border-transparent px-1 text-[13px] tabular-nums hover:border-input', !due && 'text-muted-foreground')}
            onCommit={(date) => onPatch(r.id, date ? { follow_up_date: date, follow_up_required: true } : { follow_up_date: '' })}
          />
          {due === 'overdue' && <span className="text-xs font-medium text-destructive">Overdue</span>}
          {due === 'today' && <span className="text-xs font-medium text-warning">Today</span>}
        </div>
      </td>
      <td className={cn(td, 'whitespace-nowrap')}>{jd && <Link url={jd} className="block max-w-32 truncate">Open</Link>}</td>
      <td className={cn(td, 'max-w-64 min-w-40 truncate text-muted-foreground')} title={r.notes.slice(0, 500)}>{r.notes}</td>
      <td className={cn(td, 'pr-5 whitespace-nowrap')}>
        <Button variant="ghost" size="icon-xs" title="Edit" aria-label={`Edit ${r.company_name}`} onClick={() => onOpen(r.id, true)}><PencilIcon /></Button>
        <Button variant="ghost" size="icon-xs" title="Delete" aria-label={`Delete ${r.company_name}`} onClick={() => onDelete(r)}><Trash2Icon /></Button>
      </td>
    </tr>
  )
})
