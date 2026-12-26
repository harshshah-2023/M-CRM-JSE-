import { useRef, useState, type ClipboardEvent, type ReactNode, type RefObject } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field, Select } from '@/components/fields'
import { extract, findUrls, mergeContacts } from '@/lib/extract'
import { addLinks } from '@/lib/form'
import { CONTACT_TYPES, emptyContact, SOURCES, type Contact, type RecordFields, type TextField } from '../../shared/types.ts'

type Change = (patch: Partial<RecordFields>) => void
interface FormProps { form: RecordFields; onChange: Change }

/** How a box got its value: filled from the paste, or guessed and worth a check. */
export type Marks = Partial<Record<TextField, 'filled' | 'check'>>
const MARK_STYLE = { filled: 'border-primary/60 bg-primary/8', check: 'border-warning bg-warning/10' }

export function TextInput({ form, onChange, name, label, inputRef, ...rest }: FormProps & {
  name: TextField; label: string; required?: boolean; className?: string; placeholder?: string
  inputRef?: RefObject<HTMLInputElement | null>; invalid?: boolean; marks?: Marks
}) {
  const mark = rest.marks?.[name]
  return (
    <Field label={mark === 'check' ? `${label} (check)` : label} required={rest.required} className={rest.className}>
      <Input
        ref={inputRef} className={cn('h-8 px-2', mark && MARK_STYLE[mark])} placeholder={rest.placeholder} spellCheck={false}
        value={form[name]} onChange={(e) => onChange({ [name]: e.target.value })}
        aria-invalid={rest.invalid || undefined} aria-required={rest.required || undefined}
      />
    </Field>
  )
}

export function BasicFields({ form, onChange, companyRef, companyMissing, className, marks }: FormProps & {
  companyRef?: RefObject<HTMLInputElement | null>; companyMissing?: boolean; className?: string; marks?: Marks
}) {
  const p = { form, onChange, marks }
  return (
    <div className={cn('grid grid-cols-2 gap-x-3 gap-y-2', className)}>
      <TextInput {...p} name="company_name" label="Company name" required inputRef={companyRef} invalid={companyMissing} />
      <TextInput {...p} name="job_role" label="Job role / designation" />
      <TextInput {...p} name="experience" label="Experience required" placeholder="3-5 years" />
      <TextInput {...p} name="location" label="Location" />
      <TextInput {...p} name="expected_ctc" label="Expected CTC" />
      <TextInput {...p} name="jd_url" label="Job description URL" />
      <TextInput {...p} name="linkedin_url" label="LinkedIn job URL" />
      <TextInput {...p} name="company_website" label="Company website" />
      <Field label="Source">
        <Select className={marks?.source && MARK_STYLE[marks.source]} options={SOURCES} blank="Not set" value={form.source} onChange={(e) => onChange({ source: e.target.value })} />
      </Field>
    </div>
  )
}

export function ContactFields({ form, onChange }: FormProps) {
  const [bulk, setBulk] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const { contacts } = form
  const update = (i: number, patch: Partial<Contact>) =>
    onChange({ contacts: contacts.map((c, n) => (n === i ? { ...c, ...patch } : c)) })

  /** Turn a pasted mix of names, emails and links into contact rows. Returns false if nothing was recognised. */
  function addFrom(text: string): boolean {
    const found = extract(text).contacts
    const links = findUrls(text).filter((u) => !found.some((c) => c.linkedin === u))
    if (!found.length && !links.length) return false
    const merged = mergeContacts(contacts, found)
    onChange({ contacts: merged.length ? merged : [emptyContact()], other_links: addLinks(form.other_links, links) })
    setBulk('')
    return true
  }
  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    if (addFrom(e.clipboardData.getData('text'))) e.preventDefault()
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        className="h-8 px-2" aria-label="Paste several emails or links" placeholder="Paste several emails or links here to add them all"
        value={bulk} onChange={(e) => setBulk(e.target.value)} onPaste={onPaste}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.ctrlKey) return
          e.preventDefault()
          addFrom(bulk)
        }}
      />
      <div ref={listRef} className="flex flex-col gap-2">
        {contacts.map((c, i) => {
          const input = (field: 'name' | 'designation' | 'email' | 'phone' | 'linkedin', label: string) => (
            <Input
              className="h-8 px-2" placeholder={label} aria-label={`Contact ${i + 1} ${label}`} spellCheck={false}
              value={c[field]} onChange={(e) => update(i, { [field]: e.target.value })}
            />
          )
          return (
            <div key={i} className="flex items-start gap-1 rounded-md border p-2">
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5 sm:grid-cols-2">
                {input('name', 'Name')}
                {input('email', 'Email')}
                {input('phone', 'Phone')}
                {input('linkedin', 'LinkedIn profile')}
                {input('designation', 'Designation')}
                <Select
                  options={CONTACT_TYPES} aria-label={`Contact ${i + 1} type`}
                  value={c.type} onChange={(e) => update(i, { type: e.target.value })}
                />
              </div>
              <Button
                type="button" variant="ghost" size="icon-xs" title="Remove contact" aria-label={`Remove contact ${i + 1}`}
                onClick={() => onChange({ contacts: contacts.length > 1 ? contacts.filter((_, n) => n !== i) : [emptyContact()] })}
              ><XIcon /></Button>
            </div>
          )
        })}
      </div>
      <Button
        type="button" variant="outline" size="sm" className="self-start"
        onClick={() => {
          onChange({ contacts: [...contacts, emptyContact()] })
          requestAnimationFrame(() => listRef.current?.lastElementChild?.querySelector('input')?.focus())
        }}
      ><PlusIcon /> Add contact</Button>
    </div>
  )
}

export function TextArea({ form, onChange, name, label, className, placeholder }: FormProps & {
  name: TextField; label: string; className?: string; placeholder?: string
}) {
  return (
    <Field label={label}>
      <Textarea
        className={cn('max-h-96 px-2 py-1.5', className)} placeholder={placeholder}
        value={form[name]} onChange={(e) => onChange({ [name]: e.target.value })}
      />
    </Field>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold">{children}</h2>
}
