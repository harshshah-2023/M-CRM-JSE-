import type { FlagField, RecordInput, RecordSummary } from '../../shared/types.ts'

/** Pasted links are untrusted: only http(s) becomes clickable. */
export function safeHref(value: string): string | undefined {
  const v = value.trim()
  if (!v || /\s/.test(v)) return undefined
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`)
    return url.hostname.includes('.') && !/^[a-z][a-z\d+.-]*:(?!\d)/i.test(v.replace(/^https?:/i, '')) ? url.href : undefined
  } catch {
    return undefined
  }
}

/** Local calendar date as YYYY-MM-DD, optionally some days ahead. */
export function today(daysAhead = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
/** Accepts a timestamp, or a plain date which must not shift with the time zone. */
export const formatDate = (value: string) => dateFormat.format(new Date(value.length === 10 ? `${value}T00:00` : value))

export type FollowUp = 'overdue' | 'today' | 'upcoming' | undefined
export function followUpState(r: Pick<RecordSummary, 'follow_up_required' | 'follow_up_date'>): FollowUp {
  if (!r.follow_up_required || !r.follow_up_date) return undefined
  const now = today()
  return r.follow_up_date < now ? 'overdue' : r.follow_up_date === now ? 'today' : 'upcoming'
}

/** Applying schedules the follow-up this many days (48 hours) later. */
const FOLLOW_UP_DAYS = 2

/** The change to save when a status box is ticked or cleared. */
export function statusPatch(
  r: Pick<RecordSummary, 'follow_up_date'>, field: FlagField, checked: boolean,
): RecordInput {
  if (field !== 'applied') return { [field]: checked }
  const auto = today(FOLLOW_UP_DAYS)
  if (checked) {
    // A follow-up the user already planned for later is kept.
    return { applied: true, follow_up_required: true, follow_up_date: r.follow_up_date >= today() ? r.follow_up_date : auto }
  }
  // Clearing a box ticked by mistake also takes back the date it set.
  return r.follow_up_date === auto ? { applied: false, follow_up_required: false, follow_up_date: '' } : { applied: false }
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
