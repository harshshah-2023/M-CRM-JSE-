import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { CopyIcon, PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Confirm, type ConfirmRequest } from '@/components/Confirm'
import { Field } from '@/components/fields'
import { api, errorText } from '@/lib/api'
import { csvToRecords, recordsToCsv } from '@/lib/csv'
import { download, today } from '@/lib/format'
import { getTheme, setTheme, type Theme } from '@/lib/theme'
import type { Preferences, RecordSummary, Template } from '../../shared/types.ts'

export function Settings({ records, onReload }: { records: RecordSummary[]; onReload: () => Promise<void> }) {
  const [version, setVersion] = useState(0)
  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <h1 className="text-base font-semibold">Settings &amp; templates</h1>
      <div key={version} className="mt-4 flex max-w-4xl flex-col gap-8 pb-8">
        <Templates records={records} />
        <SearchPreferences />
        <Data onReload={onReload} onRestored={() => setVersion((v) => v + 1)} />
      </div>
    </div>
  )
}

function Block({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-3 text-xs text-muted-foreground">{hint}</p>
      {children}
    </section>
  )
}

function Templates({ records }: { records: RecordSummary[] }) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [recordId, setRecordId] = useState('')
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const saved = useRef(new Map<string, string>())

  useEffect(() => {
    api.listTemplates().then((list) => {
      saved.current = new Map(list.map((t) => [t.id, JSON.stringify(t)]))
      setTemplates(list)
      setSelectedId(list[0]?.id ?? '')
    }, (err) => toast.error(errorText(err)))
  }, [])

  const selected = templates.find((t) => t.id === selectedId)
  const record = records.find((r) => r.id === recordId)
  const change = (patch: Partial<Template>) =>
    setTemplates((list) => list.map((t) => (t.id === selectedId ? { ...t, ...patch } : t)))

  async function save(t: Template) {
    const snapshot = JSON.stringify(t)
    if (saved.current.get(t.id) === snapshot) return
    if (!t.name.trim()) {
      toast.error('Template not saved. Give it a name.')
      return
    }
    try {
      await api.updateTemplate(t.id, t)
      saved.current.set(t.id, snapshot)
    } catch (err) {
      toast.error(`Template not saved. ${errorText(err)}`)
    }
  }
  async function create() {
    try {
      const t = await api.createTemplate({ name: 'New template', subject: '', body: '' })
      saved.current.set(t.id, JSON.stringify(t))
      setTemplates((list) => [...list, t])
      setSelectedId(t.id)
      requestAnimationFrame(() => nameRef.current?.select())
    } catch (err) {
      toast.error(errorText(err))
    }
  }
  async function remove(id: string) {
    try {
      await api.deleteTemplate(id)
      const rest = templates.filter((t) => t.id !== id)
      setTemplates(rest)
      setSelectedId(rest[0]?.id ?? '')
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  async function copy(what: string, text: string) {
    const recruiter = record?.contacts.find((c) => c.name && ['Recruiter', 'HR'].includes(c.type)) ?? record?.contacts.find((c) => c.name)
    const values: Record<string, string | undefined> = {
      company_name: record?.company_name, job_role: record?.job_role, recruiter_name: recruiter?.name,
    }
    const missing = new Set<string>()
    const result = text.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, key: string) => {
      if (values[key]) return values[key]
      missing.add(whole)
      return whole
    })
    try {
      await navigator.clipboard.writeText(result)
      if (record && missing.size) toast.warning(`${what} copied. Still to fill in: ${[...missing].join(', ')}`)
      else toast.success(`${what} copied`)
    } catch {
      toast.error('The browser blocked copying. Select the text and press Ctrl+C.')
    }
  }

  return (
    <Block title="Email templates" hint="Use {{company_name}}, {{recruiter_name}} and {{job_role}}. Changes save when you leave a field.">
      <div className="grid gap-4 sm:grid-cols-[13rem_1fr]">
        <div className="flex flex-col gap-0.5">
          {templates.map((t) => (
            <button
              key={t.id} aria-pressed={t.id === selectedId} onClick={() => setSelectedId(t.id)}
              className="truncate rounded-md px-2 py-1.5 text-left hover:bg-muted aria-pressed:bg-accent aria-pressed:font-medium"
            >{t.name || 'Untitled'}</button>
          ))}
          <Button variant="outline" size="sm" className="mt-1.5 self-start" onClick={create}><PlusIcon /> New template</Button>
        </div>
        {selected ? (
          <div className="flex min-w-0 flex-col gap-2" onBlur={() => void save(selected)}>
            <Field label="Template name"><Input ref={nameRef} className="h-8 px-2" value={selected.name} onChange={(e) => change({ name: e.target.value })} /></Field>
            <Field label="Subject"><Input className="h-8 px-2" value={selected.subject} onChange={(e) => change({ subject: e.target.value })} /></Field>
            <Field label="Body"><Textarea className="max-h-[32rem] min-h-48 px-2 py-1.5 leading-relaxed" value={selected.body} onChange={(e) => change({ body: e.target.value })} /></Field>
            <Field label="Fill placeholders from">
              <select className="h-8 min-w-0 rounded-md border border-input bg-background px-2" value={recordId} onChange={(e) => setRecordId(e.target.value)}>
                <option value="">Nothing, copy placeholders as they are</option>
                {records.map((r) => <option key={r.id} value={r.id}>{[r.company_name, r.job_role].filter(Boolean).join(' · ')}</option>)}
              </select>
            </Field>
            <div className="mt-1 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => copy('Subject', selected.subject)}><CopyIcon /> Copy subject</Button>
              <Button size="sm" onClick={() => copy('Body', selected.body)}><CopyIcon /> Copy body</Button>
              <Button
                size="sm" variant="ghost" className="ml-auto text-destructive"
                onClick={() => setConfirm({ title: `Delete "${selected.name}"?`, text: 'This template will be removed permanently.', action: 'Delete template', onConfirm: () => void remove(selected.id) })}
              >Delete</Button>
            </div>
          </div>
        ) : <p className="text-muted-foreground">No template selected.</p>}
      </div>
      <Confirm request={confirm} onClose={() => setConfirm(null)} />
    </Block>
  )
}

const CHOICES = {
  employment_type: ['Full-time', 'Contract', 'Part-time', 'Internship'],
  work_mode: ['Remote', 'Hybrid', 'On-site'],
} as const

function SearchPreferences() {
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  useEffect(() => { api.getPreferences().then(setPrefs, (err) => toast.error(errorText(err))) }, [])
  if (!prefs) return null

  const save = (patch: Partial<Preferences>) =>
    api.savePreferences(patch).catch((err) => toast.error(`Preferences not saved. ${errorText(err)}`))
  const input = (field: keyof Preferences, label: string, placeholder: string) => (
    <Field label={label}>
      <Input
        className="h-8 px-2" placeholder={placeholder} value={prefs[field]}
        onChange={(e) => setPrefs({ ...prefs, [field]: e.target.value })} onBlur={() => void save({ [field]: prefs[field] })}
      />
    </Field>
  )
  const choices = (field: keyof typeof CHOICES, label: string) => {
    const chosen = prefs[field].split(', ').filter(Boolean)
    return (
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {CHOICES[field].map((option) => (
            <label key={option} className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox" checked={chosen.includes(option)}
                onChange={(e) => {
                  const next = CHOICES[field].filter((o) => (o === option ? e.target.checked : chosen.includes(o))).join(', ')
                  setPrefs({ ...prefs, [field]: next })
                  void save({ [field]: next })
                }}
              /> {option}
            </label>
          ))}
        </div>
      </fieldset>
    )
  }
  return (
    <Block title="Search preferences" hint="For your own reference. They never limit what you can add. Changes save when you leave a field.">
      <div className="grid gap-3 sm:grid-cols-2">
        {input('job_roles', 'Preferred job roles', 'Python Developer, Backend Engineer')}
        {input('locations', 'Preferred locations', 'Mumbai, Pune')}
        {input('technologies', 'Preferred technologies', 'Python, FastAPI, PostgreSQL')}
        {input('min_ctc', 'Minimum expected CTC', '18 LPA')}
        {choices('employment_type', 'Employment type')}
        {choices('work_mode', 'Work mode')}
      </div>
    </Block>
  )
}

function Data({ onReload, onRestored }: { onReload: () => Promise<void>; onRestored: () => void }) {
  const [theme, setThemeState] = useState<Theme>(getTheme)
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const csvRef = useRef<HTMLInputElement>(null)
  const backupRef = useRef<HTMLInputElement>(null)

  async function run(task: () => Promise<void>) {
    setBusy(true)
    try { await task() } catch (err) { toast.error(errorText(err)) } finally { setBusy(false) }
  }
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // Lets the same file be chosen again.
    return file
  }

  const exportCsv = () => run(async () => {
    const { records } = await api.backup()
    download(`mini-crm-${today()}.csv`, recordsToCsv(records), 'text/csv;charset=utf-8')
  })
  const importCsv = (file: File) => run(async () => {
    const parsed = csvToRecords(await file.text())
    setProblems(parsed.problems)
    if (!parsed.records.length) {
      toast.error('No records were imported')
      return
    }
    const { added, skipped } = await api.importRecords(parsed.records)
    await onReload()
    toast.success(`${added} imported${skipped ? `, ${skipped} skipped because they already exist` : ''}`)
  })
  const backup = () => run(async () => {
    download(`mini-crm-backup-${today()}.json`, JSON.stringify(await api.backup(), null, 2), 'application/json')
  })
  async function chooseBackup(file: File) {
    let data: { records?: unknown }
    try { data = JSON.parse(await file.text()) } catch { data = {} }
    if (!Array.isArray(data?.records)) {
      toast.error('This is not a MINI CRM backup file')
      return
    }
    setConfirm({
      title: 'Replace everything with this backup?',
      text: `The backup holds ${data.records.length} records. Your current records, templates and preferences will be replaced. A copy of the current database is kept in data\\backups first.`,
      action: 'Replace everything',
      onConfirm: () => run(async () => {
        const { records } = await api.restore(data)
        await onReload()
        onRestored()
        toast.success(`Backup restored: ${records} records`)
      }),
    })
  }

  return (
    <Block title="Data and appearance" hint="Everything is stored on this computer in data\minicrm.db.">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={exportCsv}>Export CSV</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => csvRef.current?.click()}>Import CSV</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={backup}>Download backup</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => backupRef.current?.click()}>Restore backup</Button>
          <input ref={csvRef} type="file" accept=".csv,text/csv" hidden aria-label="CSV file" onChange={(e) => { const f = pick(e); if (f) void importCsv(f) }} />
          <input ref={backupRef} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => { const f = pick(e); if (f) void chooseBackup(f) }} />
        </div>
        {problems.length > 0 && (
          <div role="alert" className="rounded-md border px-3 py-2 text-xs">
            <p className="font-medium">Some rows need attention</p>
            <ul className="mt-1 max-h-40 list-inside list-disc overflow-y-auto text-muted-foreground">
              {problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </div>
        )}
        <fieldset className="flex items-center gap-4">
          <legend className="mb-1.5 text-xs font-medium text-muted-foreground">Theme</legend>
          {(['light', 'dark', 'system'] as const).map((t) => (
            <label key={t} className="flex cursor-pointer items-center gap-1.5 capitalize">
              <input type="radio" name="theme" className="accent-primary" checked={theme === t} onChange={() => { setTheme(t); setThemeState(t) }} /> {t}
            </label>
          ))}
        </fieldset>
      </div>
      <Confirm request={confirm} onClose={() => setConfirm(null)} />
    </Block>
  )
}
