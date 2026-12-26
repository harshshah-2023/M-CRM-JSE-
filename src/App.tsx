import { useCallback, useEffect, useRef, useState } from 'react'
import { ChartColumnIcon, MoonIcon, SettingsIcon, SquarePenIcon, SunIcon, Table2Icon } from 'lucide-react'
import { toast, Toaster } from 'sonner'
import { Button } from '@/components/ui/button'
import { Confirm, type ConfirmRequest } from '@/components/Confirm'
import { RecordSheet } from '@/components/RecordSheet'
import { api, errorText } from '@/lib/api'
import { setTheme, useTheme } from '@/lib/theme'
import { AddEntry } from '@/pages/AddEntry'
import { Analysis } from '@/pages/Analysis'
import { DEFAULT_VIEW, Records } from '@/pages/Records'
import { Settings } from '@/pages/Settings'
import type { CrmRecord, RecordInput, RecordSummary } from '../shared/types.ts'

const PAGES = [
  { hash: '#/add', label: 'Add entry', icon: SquarePenIcon },
  { hash: '#/records', label: 'All records', icon: Table2Icon },
  { hash: '#/analysis', label: 'Analysis', icon: ChartColumnIcon },
  { hash: '#/settings', label: 'Settings & templates', icon: SettingsIcon },
]
const currentPage = () => PAGES.find((p) => p.hash === location.hash)?.hash ?? '#/add'

export function App() {
  const { dark } = useTheme()
  const [page, setPage] = useState(currentPage)
  const [records, setRecords] = useState<RecordSummary[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [view, setView] = useState(DEFAULT_VIEW)
  const [open, setOpen] = useState<{ id: string; edit: boolean } | null>(null)
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  // Counts local writes, so a slow reload cannot overwrite a newer checkbox change.
  const writes = useRef(0)

  const reload = useCallback(async () => {
    const before = writes.current
    try {
      const list = await api.listRecords()
      if (writes.current === before) setRecords(list)
      setLoadError('')
    } catch (err) {
      setLoadError(errorText(err))
    }
  }, [])

  useEffect(() => {
    void reload()
    const onHash = () => setPage(currentPage())
    const onFocus = () => void reload() // Picks up changes made in another tab.
    window.addEventListener('hashchange', onHash)
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('focus', onFocus)
    }
  }, [reload])

  const replace = (r: CrmRecord) => setRecords((list) => list?.map((x) => (x.id === r.id ? r : x)) ?? null)

  const onPatch = useCallback(async (id: string, patch: RecordInput) => {
    writes.current++
    setRecords((list) => list?.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? null)
    try {
      await api.updateRecord(id, patch)
    } catch (err) {
      toast.error(`Not saved. ${errorText(err)}`)
      await reload()
    } finally {
      writes.current++
    }
  }, [reload])

  const onOpen = useCallback((id: string, edit = false) => setOpen({ id, edit }), [])

  const onDelete = useCallback((...targets: RecordSummary[]) => {
    const what = targets.length === 1 ? targets[0].company_name : `${targets.length} records`
    setConfirm({
      title: `Delete ${what}?`,
      text: `The ${targets.length === 1 ? 'record, its' : 'records, their'} contacts and pasted text will be removed permanently.`,
      action: targets.length === 1 ? 'Delete record' : 'Delete records',
      onConfirm: async () => {
        const deleted = new Set<string>()
        try {
          for (const { id } of targets) {
            await api.deleteRecord(id)
            deleted.add(id)
          }
          setOpen(null)
          toast.success(`${what} deleted`)
        } catch (err) {
          toast.error(`${deleted.size ? `Only ${deleted.size} of ${what} deleted` : 'Not deleted'}. ${errorText(err)}`)
        } finally {
          writes.current++
          setRecords((list) => list?.filter((r) => !deleted.has(r.id)) ?? null)
        }
      },
    })
  }, [])

  function onCreated(record: CrmRecord, stay: boolean) {
    writes.current++
    setRecords((list) => [record, ...(list ?? [])])
    setView(DEFAULT_VIEW) // An old filter must not hide the new record.
    if (!stay) location.hash = '#/records'
  }

  const opened = open && records?.find((r) => r.id === open.id)

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <nav aria-label="Main" className="flex shrink-0 items-center gap-1 border-b bg-sidebar px-3 py-2 md:w-14 md:flex-col md:items-stretch xl:w-52 md:border-r md:border-b-0 md:py-3">
        <span className="mr-auto px-2 font-semibold whitespace-nowrap md:mb-3 md:hidden xl:inline">MINI CRM</span>
        {PAGES.map(({ hash, label, icon: Icon }) => (
          <a
            key={hash} href={hash} title={label} aria-current={page === hash ? 'page' : undefined} aria-label={label}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground aria-[current]:bg-accent aria-[current]:font-medium aria-[current]:text-foreground"
          ><Icon className="size-4" /><span className="hidden xl:inline">{label}</span></a>
        ))}
        <button
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          title={dark ? 'Switch to light theme' : 'Switch to dark theme'} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground md:mt-auto"
        >{dark ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}<span className="hidden xl:inline">{dark ? 'Light theme' : 'Dark theme'}</span></button>
      </nav>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {loadError && (
          <div role="alert" className="flex items-center gap-3 border-b bg-overdue px-5 py-2">
            {loadError}<Button size="xs" variant="outline" onClick={reload}>Try again</Button>
          </div>
        )}
        <div className="min-h-0 flex-1">
          {page === '#/add' && <AddEntry onSaved={onCreated} />}
          {page === '#/records' && records && (
            <Records
              records={records} view={view} onView={setView} onAdd={() => { location.hash = '#/add' }}
              onOpen={onOpen} onPatch={onPatch} onDelete={onDelete}
            />
          )}
          {page === '#/analysis' && records && <Analysis records={records} />}
          {page === '#/settings' && <Settings records={records ?? []} onReload={reload} />}
        </div>
      </main>

      {opened && (
        <RecordSheet
          key={opened.id} summary={opened} startEditing={open.edit} onClose={() => setOpen(null)}
          onPatch={onPatch} onDelete={onDelete} onSaved={(r) => { writes.current++; replace(r) }}
        />
      )}
      <Confirm request={confirm} onClose={() => setConfirm(null)} />
      <Toaster position="bottom-right" toastOptions={{ style: { background: 'var(--background)', color: 'var(--foreground)', borderColor: 'var(--border)' } }} />
    </div>
  )
}
