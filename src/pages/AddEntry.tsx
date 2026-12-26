import { useEffect, useRef, useState } from 'react'
import { SparklesIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { BasicFields, ContactFields, SectionTitle, TextArea, TextInput, type Marks } from '@/components/RecordForm'
import { api, errorText } from '@/lib/api'
import { extract } from '@/lib/extract'
import { applyExtraction, emptyForm, isEmptyForm, toForm } from '@/lib/form'
import type { CrmRecord, RecordFields } from '../../shared/types.ts'

const DRAFT = 'minicrm.draft'
const QUICK = 'minicrm.quickAdd'
const AUTOFILL = 'minicrm.autofill'

function loadDraft(): RecordFields {
  try {
    return toForm(JSON.parse(localStorage.getItem(DRAFT) ?? '{}'))
  } catch {
    return emptyForm()
  }
}

export function AddEntry({ onSaved }: { onSaved: (record: CrmRecord, stay: boolean) => void }) {
  const [form, setForm] = useState(loadDraft)
  const [quick, setQuick] = useState(() => localStorage.getItem(QUICK) === '1')
  const [autofill, setAutofill] = useState(() => localStorage.getItem(AUTOFILL) !== '0')
  const [filled, setFilled] = useState<{ labels: string[]; before: RecordFields } | null>(null)
  const [marks, setMarks] = useState<Marks>({})
  // Starts as a single paste box; the detail boxes appear once there is something to show.
  const [expanded, setExpanded] = useState(() => !isEmptyForm(form))
  const extractedText = useRef(form.raw_text)
  const [companyMissing, setCompanyMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const companyRef = useRef<HTMLInputElement>(null)
  const pasteRef = useRef<HTMLTextAreaElement>(null)
  const justPasted = useRef(false)
  const savingRef = useRef(false)

  // Written on every change, so a closed tab or a crash loses nothing.
  useEffect(() => {
    try {
      if (isEmptyForm(form)) localStorage.removeItem(DRAFT)
      else localStorage.setItem(DRAFT, JSON.stringify(form))
    } catch { /* Storage full: the form still works, only the draft copy is skipped. */ }
  }, [form])

  const focusStart = () => (quick ? companyRef : pasteRef).current?.focus()
  useEffect(focusStart, [quick])

  function change(patch: Partial<RecordFields>) {
    setForm((f) => ({ ...f, ...patch }))
    setFilled(null)
    // A box the user has edited is theirs, so it loses its highlight.
    setMarks((m) => Object.fromEntries(Object.entries(m).filter(([field]) => !(field in patch))))
    if (patch.company_name) setCompanyMissing(false)
  }

  const focusCompany = () => requestAnimationFrame(() => companyRef.current?.focus())
  /** True when text was typed or changed since the boxes were last filled. */
  const needsExtraction = () => autofill && !quick && form.raw_text.trim() !== '' && form.raw_text !== extractedText.current

  function runExtraction(base: RecordFields, manual: boolean) {
    const result = applyExtraction(base, extract(base.raw_text))
    extractedText.current = base.raw_text
    setExpanded(true)
    setForm(result.form)
    setMarks((m) => ({ ...m, ...result.marks }))
    setFilled(result.filled.length ? { labels: result.filled, before: base } : null)
    if (result.form.company_name.trim()) setCompanyMissing(false)
    else if (justPasted.current) focusCompany() // The one box that is still needed.
    if (manual && !result.filled.length) toast('Nothing new to fill in from the pasted text')
    return result.form
  }

  async function save(stay: boolean) {
    if (savingRef.current) return
    const entry = needsExtraction() ? runExtraction(form, false) : form
    if (!entry.company_name.trim()) {
      setCompanyMissing(true)
      setExpanded(true)
      focusCompany()
      return
    }
    savingRef.current = true
    setSaving(true)
    try {
      const record = await api.createRecord(entry)
      localStorage.removeItem(DRAFT)
      reset()
      toast.success(`${record.company_name} saved`)
      onSaved(record, stay)
      if (stay) focusStart()
    } catch (err) {
      toast.error(`Not saved. ${errorText(err)}`)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function reset() {
    setForm(emptyForm())
    setFilled(null)
    setMarks({})
    setCompanyMissing(false)
    setExpanded(false)
    extractedText.current = ''
  }

  function clear() {
    const before = form
    reset()
    focusStart()
    if (!isEmptyForm(before)) toast('Form cleared', { action: { label: 'Undo', onClick: () => { extractedText.current = before.raw_text; setForm(before); setExpanded(true) } } })
  }

  const p = { form, onChange: change }
  const missing = companyMissing && <p role="alert" className="text-xs text-destructive">Enter a company name to save.</p>

  return (
    <form
      className="flex h-full flex-col"
      onSubmit={(e) => { e.preventDefault(); void save(false) }}
      onKeyDown={(e) => {
        if (!(e.ctrlKey || e.metaKey)) return
        if (e.key === 'Enter') { e.preventDefault(); void save(true) }
        if (e.key.toLowerCase() === 's') { e.preventDefault(); void save(false) }
      }}
    >
      <header className="flex items-center justify-between gap-3 border-b px-5 py-2.5">
        <h1 className="text-base font-semibold">Add entry</h1>
        <div role="group" aria-label="Entry mode" className="flex rounded-md border p-0.5">
          {[['Paste', false], ['Quick add', true]].map(([label, value]) => (
            <button
              key={String(label)} type="button" aria-pressed={quick === value}
              className="rounded-[5px] px-2.5 py-1 text-xs font-medium text-muted-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
              onClick={() => { setQuick(value as boolean); localStorage.setItem(QUICK, value ? '1' : '0') }}
            >{label}</button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {quick ? (
          <div className="flex max-w-xl flex-col gap-3">
            <TextInput {...p} name="company_name" label="Company name" required inputRef={companyRef} invalid={companyMissing} />
            {missing}
            <TextInput {...p} name="job_role" label="Job role" />
            <TextInput {...p} name="experience" label="Experience required" placeholder="3-5 years" />
            <TextInput {...p} name="jd_url" label="Job link" />
            <TextArea {...p} name="notes" label="Notes" className="min-h-32" />
            {(form.raw_text || form.other_links || form.contacts.some((c) => c.name || c.email)) && (
              <p className="text-xs text-muted-foreground">Details entered in Paste mode are kept and will be saved too.</p>
            )}
          </div>
        ) : (
          <div className={cn('grid grid-cols-1 gap-5', expanded ? 'max-w-7xl lg:h-full lg:grid-cols-[2fr_3fr]' : 'h-full max-w-4xl')}>
            <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <SectionTitle><label htmlFor="paste">Paste information here</label></SectionTitle>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox" checked={autofill}
                    onChange={(e) => { setAutofill(e.target.checked); localStorage.setItem(AUTOFILL, e.target.checked ? '1' : '0') }}
                  /> Fill the boxes for me
                </label>
              </div>
              <Textarea
                id="paste" ref={pasteRef}
                className={cn('field-sizing-fixed flex-1 resize-none leading-relaxed', expanded ? 'min-h-40 lg:min-h-72' : 'min-h-60')}
                placeholder="Paste everything in one go: job post, recruiter email, HR message, links. The details are picked out for you, and your text is saved exactly as pasted."
                value={form.raw_text}
                onPaste={() => { justPasted.current = true }}
                onChange={(e) => {
                  const next = { ...form, raw_text: e.target.value }
                  if (justPasted.current && autofill) runExtraction(next, false)
                  else change({ raw_text: next.raw_text })
                  if (justPasted.current) setExpanded(true)
                  justPasted.current = false
                }}
                onBlur={() => { if (needsExtraction()) runExtraction(form, false) }}
              />
              <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {expanded ? (
                  <>
                    <Button type="button" variant="outline" size="xs" disabled={!form.raw_text.trim()} onClick={() => runExtraction(form, true)}>
                      <SparklesIcon /> Fill empty boxes
                    </Button>
                    {filled && (
                      <span role="status">
                        Filled in {filled.labels.join(', ')}.{' '}
                        <button type="button" className="font-medium text-primary hover:underline" onClick={() => { setForm(filled.before); setFilled(null); setMarks({}) }}>Undo</button>
                      </span>
                    )}
                  </>
                ) : (
                  <button type="button" className="font-medium text-primary hover:underline" onClick={() => { setExpanded(true); focusCompany() }}>
                    Type the details myself
                  </button>
                )}
              </div>
            </div>
            {expanded && (
              <div className="flex min-w-0 flex-col gap-4 lg:overflow-y-auto lg:px-1 lg:pb-1">
                <div className="flex flex-col gap-1.5">
                  <BasicFields {...p} marks={marks} companyRef={companyRef} companyMissing={companyMissing} />
                  {missing}
                </div>
                <section className="flex flex-col gap-1.5">
                  <SectionTitle>Contacts</SectionTitle>
                  <ContactFields {...p} />
                </section>
                <TextArea {...p} name="notes" label="Notes" placeholder="Conversations, interview prep, follow-ups" />
                <TextArea {...p} name="job_description" label="Job description" className="max-h-48" />
                <TextArea {...p} name="other_links" label="Other links" placeholder="One per line" className="min-h-14" />
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t bg-background px-5 py-2.5">
        <Button type="submit" size="sm" disabled={saving} title="Ctrl+S">Save entry</Button>
        <Button type="button" size="sm" variant="outline" disabled={saving} title="Ctrl+Enter" onClick={() => save(true)}>Save &amp; add another</Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>Clear form</Button>
        <span className="ml-auto hidden text-xs text-muted-foreground md:inline">
          Ctrl+S saves and opens the table. Ctrl+Enter saves and starts another.
        </span>
      </footer>
    </form>
  )
}
