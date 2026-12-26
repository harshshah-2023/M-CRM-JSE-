import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Confirm } from '@/components/Confirm'
import { DateInput, Emails, Field, Link, LinkedText } from '@/components/fields'
import { BasicFields, ContactFields, SectionTitle, TextArea } from '@/components/RecordForm'
import { STATUS } from '@/components/status'
import { api, errorText } from '@/lib/api'
import { followUpState, formatDate, statusPatch } from '@/lib/format'
import { toForm } from '@/lib/form'
import type { CrmRecord, RecordFields, RecordInput, RecordSummary } from '../../shared/types.ts'

interface Props {
  summary: RecordSummary
  startEditing: boolean
  onClose: () => void
  onPatch: (id: string, patch: RecordInput) => void
  onDelete: (record: RecordSummary) => void
  onSaved: (record: CrmRecord) => void
}

export function RecordSheet({ summary, startEditing, onClose, onPatch, onDelete, onSaved }: Props) {
  const [full, setFull] = useState<CrmRecord | null>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState<RecordFields | null>(null)
  const [original, setOriginal] = useState('')
  const [discard, setDiscard] = useState<(() => void) | null>(null)
  const [saving, setSaving] = useState(false)

  function edit(record: CrmRecord) {
    const next = toForm(record)
    setOriginal(JSON.stringify(next))
    setForm(next)
  }
  useEffect(() => {
    let stale = false
    api.getRecord(summary.id).then((r) => {
      if (stale) return
      setFull(r)
      if (startEditing) edit(r)
    }, (err) => { if (!stale) setError(errorText(err)) })
    return () => { stale = true }
  }, [summary.id, startEditing])

  // The table row holds the newest checkbox state; the full record adds the long text.
  const record: CrmRecord | null = full && { ...full, ...summary }

  const dirty = form !== null && JSON.stringify(form) !== original
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const leave = (then: () => void) => (dirty ? setDiscard(() => then) : then())

  async function save() {
    if (!form || saving) return
    if (!form.company_name.trim()) {
      toast.error('Enter a company name to save.')
      return
    }
    setSaving(true)
    try {
      const saved = await api.updateRecord(summary.id, form)
      setFull(saved)
      setForm(null)
      onSaved(saved)
      toast.success('Changes saved')
    } catch (err) {
      toast.error(`Not saved. ${errorText(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const change = (patch: Partial<RecordFields>) => setForm((f) => f && { ...f, ...patch })

  return (
    <>
      <Sheet open onOpenChange={(open) => { if (!open) leave(onClose) }}>
        <SheetContent
          className="w-full gap-0 sm:max-w-2xl"
          onKeyDown={(e) => {
            if (form && (e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
              e.preventDefault()
              void save()
            }
          }}
        >
          <div className="border-b py-3 pr-12 pl-5">
            <SheetTitle className="text-base break-words">{summary.company_name}</SheetTitle>
            <SheetDescription>
              {[summary.job_role, summary.location, `Added ${formatDate(summary.created_at)}`].filter(Boolean).join(' · ')}
            </SheetDescription>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {error ? <p className="text-destructive">{error}</p> : !record ? <p className="text-muted-foreground">Loading…</p> : form ? (
              <div className="flex flex-col gap-4">
                <BasicFields form={form} onChange={change} />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <StatusChecks record={form} onPatch={change} />
                </div>
                <section className="flex flex-col gap-1.5"><SectionTitle>Contacts</SectionTitle><ContactFields form={form} onChange={change} /></section>
                <TextArea form={form} onChange={change} name="notes" label="Notes" className="min-h-28" />
                <TextArea form={form} onChange={change} name="job_description" label="Job description" className="min-h-28" />
                <TextArea form={form} onChange={change} name="other_links" label="Other links" />
                <TextArea form={form} onChange={change} name="raw_text" label="Original pasted text" className="min-h-28" />
              </div>
            ) : (
              <Details record={record} onPatch={(patch) => onPatch(record.id, patch)} />
            )}
          </div>

          <div className="flex gap-2 border-t px-5 py-2.5">
            {form ? (
              <>
                <Button size="sm" disabled={saving} onClick={save}>Save changes</Button>
                <Button size="sm" variant="ghost" onClick={() => leave(() => setForm(null))}>Cancel</Button>
              </>
            ) : (
              <>
                <Button size="sm" disabled={!record} onClick={() => record && edit(record)}>Edit</Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onDelete(summary)}>Delete</Button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <Confirm
        request={discard && {
          title: 'Discard your changes?', text: 'Your edits to this record have not been saved.', action: 'Discard', onConfirm: discard,
        }}
        onClose={() => setDiscard(null)}
      />
    </>
  )
}

function StatusChecks({ record, onPatch }: { record: RecordFields; onPatch: (patch: Partial<RecordFields>) => void }) {
  const due = followUpState(record)
  return (
    <>
      {STATUS.map((s) => (
        <label key={s.field} className="flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" className={s.accent} checked={record[s.field]} onChange={(e) => onPatch(statusPatch(record, s.field, e.target.checked))} />
          {s.label}
        </label>
      ))}
      <Field label="Follow-up date" className="flex-row items-center gap-2">
        <DateInput
          value={record.follow_up_date}
          onCommit={(date) => onPatch(date ? { follow_up_date: date, follow_up_required: true } : { follow_up_date: '' })}
        />
      </Field>
      {due === 'overdue' && <span className="text-xs font-medium text-destructive">Overdue</span>}
      {due === 'today' && <span className="text-xs font-medium text-warning">Due today</span>}
    </>
  )
}

function Details({ record: r, onPatch }: { record: CrmRecord; onPatch: (patch: RecordInput) => void }) {
  const facts: [string, ReactNode][] = [
    ['Source', r.source],
    ['Experience required', r.experience],
    ['Expected CTC', r.expected_ctc],
    ['Job description link', r.jd_url && <Link url={r.jd_url} />],
    ['LinkedIn job', r.linkedin_url && <Link url={r.linkedin_url} />],
    ['Company website', r.company_website && <Link url={r.company_website} />],
    ['Other links', r.other_links && <LinkedText text={r.other_links} />],
  ]
  const shown = facts.filter(([, v]) => v)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><StatusChecks record={r} onPatch={onPatch} /></div>
      {shown.length > 0 && (
        <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1.5">
          {shown.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {r.contacts.length > 0 && (
        <Section title="Contacts">
          <ul className="divide-y rounded-md border">
            {r.contacts.map((c, i) => (
              <li key={i} className="px-3 py-2">
                <div>
                  <span className="font-medium">{c.name || 'Name not recorded'}</span>
                  <span className="text-muted-foreground"> {[c.type, c.designation].filter(Boolean).join(', ')}</span>
                </div>
                <div className="flex flex-wrap gap-x-4 break-all">
                  {c.email && <span><Emails value={c.email} /></span>}
                  {c.phone && <a className="text-primary hover:underline" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>{c.phone}</a>}
                  {c.linkedin && <Link url={c.linkedin} />}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {r.notes && <Section title="Notes"><LinkedText text={r.notes} /></Section>}
      {r.job_description && <Section title="Job description"><LinkedText text={r.job_description} /></Section>}
      {r.raw_text && (
        <Section title="Original pasted text">
          <div className="rounded-md bg-muted px-3 py-2"><LinkedText text={r.raw_text} /></div>
        </Section>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="flex flex-col gap-1.5"><SectionTitle>{title}</SectionTitle>{children}</section>
}
