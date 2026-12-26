import { useMemo } from 'react'
import { SectionTitle } from '@/components/RecordForm'
import { STATUS } from '@/components/status'
import { followUpState } from '@/lib/format'
import type { RecordSummary } from '../../shared/types.ts'

type Bar = [label: string, count: number]
const TOP = 6
const percent = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)

/** Counts per value, largest first. Everything past the top few is added up as "All others". */
function countBy(records: RecordSummary[], valueOf: (r: RecordSummary) => string): Bar[] {
  const groups = new Map<string, Bar>()
  for (const r of records) {
    const label = valueOf(r).trim() || 'Not set'
    const bar = groups.get(label.toLowerCase())
    if (bar) bar[1]++
    else groups.set(label.toLowerCase(), [label, 1])
  }
  const bars = [...groups.values()].sort((a, b) => b[1] - a[1])
  if (bars.length <= TOP) return bars
  return [...bars.slice(0, TOP - 1), ['All others', bars.slice(TOP - 1).reduce((sum, [, n]) => sum + n, 0)]]
}

export function Analysis({ records }: { records: RecordSummary[] }) {
  const stats = useMemo(() => {
    const applied = records.filter((r) => r.applied)
    return {
      applied: applied.length,
      calls: applied.filter((r) => r.got_call).length,
      due: records.filter((r) => ['today', 'overdue'].includes(followUpState(r) ?? '')).length,
      status: STATUS.map((s): Bar => [s.label, records.filter((r) => r[s.field]).length]),
      source: countBy(records, (r) => r.source),
      experience: countBy(records, (r) => r.experience),
      role: countBy(records, (r) => r.job_role),
    }
  }, [records])
  const total = records.length

  const tiles: [string, string | number, string][] = [
    ['Total records', total, `${total - stats.applied} not applied yet`],
    ['Applied', stats.applied, `${percent(stats.applied, total)}% of all records`],
    ['Call rate', stats.applied ? `${percent(stats.calls, stats.applied)}%` : '–', `${stats.calls} of ${stats.applied} applied got a call`],
    ['Follow-ups due', stats.due, 'Today or overdue'],
  ]

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <h1 className="text-base font-semibold">Analysis</h1>
      {total === 0 ? <p className="mt-2 text-muted-foreground">Add a few entries and their numbers will show up here.</p> : (
        <div className="mt-4 flex max-w-5xl flex-col gap-4 pb-8">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {tiles.map(([label, value, hint]) => (
              <div key={label} className="rounded-md border px-4 py-3">
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-semibold">{value}</dd>
                <dd className="text-xs text-muted-foreground">{hint}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-4 lg:grid-cols-2">
            <Bars title="Status" bars={stats.status} total={total} />
            <Bars title="Source" bars={stats.source} total={total} />
            <Bars title="Job role" bars={stats.role} total={total} />
            <Bars title="Experience required" bars={stats.experience} total={total} />
          </div>
        </div>
      )}
    </div>
  )
}

/** Each bar is its share of all records, so lengths compare across the charts. */
function Bars({ title, bars, total }: { title: string; bars: Bar[]; total: number }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-md border px-4 py-3">
      <SectionTitle>{title}</SectionTitle>
      <ul className="flex flex-col gap-2">
        {bars.map(([label, count]) => (
          <li key={label} title={`${label}: ${count} of ${total} records`} className="grid grid-cols-[8rem_1fr_5rem] items-center gap-3">
            <span className="truncate">{label}</span>
            <span className="h-3"><span className="block h-full rounded-r bg-primary" style={{ width: `${(count / total) * 100}%` }} /></span>
            <span className="text-right text-muted-foreground tabular-nums"><span className="text-foreground">{count}</span> ({percent(count, total)}%)</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
