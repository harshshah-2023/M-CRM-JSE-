import { CONTACT_FIELDS, emptyContact, FLAG_FIELDS, TEXT_FIELDS, type RecordFields } from '../../shared/types.ts'
import type { Marks } from '@/components/RecordForm'
import { findUrls, mergeContacts, type Extracted } from './extract.ts'

export function emptyForm(): RecordFields {
  return {
    ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, ''])),
    ...Object.fromEntries(FLAG_FIELDS.map((f) => [f, false])),
    contacts: [emptyContact()],
  } as RecordFields
}

/** Pick just the editable fields out of a record or a stored draft. */
export function toForm(source: Partial<RecordFields>): RecordFields {
  const form = emptyForm()
  for (const f of TEXT_FIELDS) if (typeof source[f] === 'string') form[f] = source[f]
  for (const f of FLAG_FIELDS) if (typeof source[f] === 'boolean') form[f] = source[f]
  if (Array.isArray(source.contacts) && source.contacts.length) {
    form.contacts = source.contacts.map((c) => {
      const contact = emptyContact()
      for (const f of CONTACT_FIELDS) if (typeof c?.[f] === 'string') contact[f] = c[f]
      return contact
    })
  }
  return form
}

export const isEmptyForm = (form: RecordFields) => JSON.stringify(form) === JSON.stringify(emptyForm())

export const addLinks = (current: string, urls: string[]) => {
  const have = new Set(findUrls(current))
  return [current.trim(), ...urls.filter((u) => !have.has(u))].filter(Boolean).join('\n')
}

const FILLABLE = [
  ['company_name', 'company'], ['job_role', 'role'], ['experience', 'experience'], ['location', 'location'], ['expected_ctc', 'expected CTC'],
  ['source', 'source'], ['jd_url', 'JD link'], ['linkedin_url', 'LinkedIn job link'], ['company_website', 'website'],
  ['job_description', 'job description'],
] as const

/** Fill empty fields only. Links whose field is already taken go to "other links" so none are lost. */
export function applyExtraction(form: RecordFields, found: Extracted): { form: RecordFields; filled: string[]; marks: Marks } {
  const next = { ...form }
  const filled: string[] = []
  const marks: Marks = {}
  const spare = [...found.other_links]
  for (const [field, label] of FILLABLE) {
    if (!found[field] || found[field] === form[field]) continue
    if (!form[field].trim()) {
      next[field] = found[field]
      filled.push(label)
      marks[field] = (found.guessed as string[]).includes(field) ? 'check' : 'filled'
    } else if (field.endsWith('_url') || field === 'company_website') spare.push(found[field])
  }
  const used = new Set([next.jd_url, next.linkedin_url, next.company_website])
  next.other_links = addLinks(form.other_links, spare.filter((u) => !used.has(u)))
  if (next.other_links !== form.other_links.trim()) filled.push('other links')

  if (found.contacts.length) {
    const before = mergeContacts(form.contacts, [])
    const merged = mergeContacts(form.contacts, found.contacts)
    if (JSON.stringify(merged) !== JSON.stringify(before)) {
      next.contacts = merged
      const added = merged.length - before.length
      filled.push(added > 0 ? `${added} contact${added > 1 ? 's' : ''}` : 'contact details')
    }
  }
  return { form: next, filled, marks }
}
