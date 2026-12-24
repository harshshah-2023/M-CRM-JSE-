import type { FlagField } from '../../shared/types.ts'

export const STATUS: { field: FlagField; label: string; accent: string; cell: string }[] = [
  { field: 'applied', label: 'Applied', accent: 'accent-emerald-600', cell: 'bg-emerald-500/12' },
  { field: 'got_call', label: 'Got call', accent: 'accent-sky-600', cell: 'bg-sky-500/12' },
  { field: 'interview', label: 'Interview', accent: 'accent-violet-600', cell: 'bg-violet-500/12' },
  { field: 'rejected', label: 'Rejected', accent: 'accent-red-600', cell: 'bg-red-500/12' },
  { field: 'follow_up_required', label: 'Follow-up', accent: 'accent-amber-600', cell: 'bg-amber-500/12' },
]
