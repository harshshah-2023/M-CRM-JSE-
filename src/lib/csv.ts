import Papa from 'papaparse'
import {
  CONTACT_FIELDS, emptyContact, type Contact, type CrmRecord, type FlagField, type ImportRecord, type TextField,
} from '../../shared/types.ts'

const TEXT_COLUMNS: [TextField, string][] = [
  ['company_name', 'Company Name'], ['job_role', 'Job Role'], ['experience', 'Experience Required'], ['location', 'Location'],
  ['jd_url', 'JD Link'], ['linkedin_url', 'LinkedIn Job URL'], ['company_website', 'Company Website'],
  ['expected_ctc', 'Expected CTC'], ['source', 'Source'], ['follow_up_date', 'Follow-up Date'],
  ['notes', 'Notes'], ['other_links', 'Other Links'], ['job_description', 'Job Description'],
  ['raw_text', 'Original Pasted Text'],
]
const FLAG_COLUMNS: [FlagField, string][] = [
  ['applied', 'Applied'], ['got_call', 'Got Call'], ['interview', 'Interview'], ['rejected', 'Rejected'],
  ['follow_up_required', 'Follow-up Required'],
]
const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Other header spellings accepted on import, normalised to letters and digits. */
const ALIASES: Record<string, string> = {
  company: 'company_name', role: 'job_role', designation: 'job_role', jobdesignation: 'job_role', jobtitle: 'job_role',
  position: 'job_role', experience: 'experience', exp: 'experience', yearsofexperience: 'experience', joblocation: 'location', joblink: 'jd_url', jdurl: 'jd_url', jobdescriptionurl: 'jd_url',
  joburl: 'jd_url', website: 'company_website', linkedinurl: 'linkedin_url', ctc: 'expected_ctc', followup: 'follow_up_required',
  followupdate: 'follow_up_date', note: 'notes', date: 'created_at', entrydate: 'created_at', recordid: 'id',
  recruiter: 'c:name', recruitername: 'c:name', recruiternames: 'c:name', hrname: 'c:name', contactname: 'c:name',
  recruiteremail: 'c:email', recruiteremails: 'c:email', email: 'c:email', emailaddress: 'c:email',
  phone: 'c:phone', phonenumber: 'c:phone', mobile: 'c:phone', recruiterphone: 'c:phone', contactsjson: 'contacts',
}
for (const [field, header] of [...TEXT_COLUMNS, ...FLAG_COLUMNS]) ALIASES[norm(header)] = field

// Excel runs cells that start with these characters as formulas, so export them with a leading apostrophe.
const guard = (v: string) => (/^'*[=+\-@\t\r]/.test(v) ? `'${v}` : v)
const unguard = (v: string) => (/^'+[=+\-@\t\r]/.test(v) ? v.slice(1) : v)

export function recordsToCsv(records: CrmRecord[]): string {
  const rows = records.map((r) => {
    const row: Record<string, string> = {}
    for (const [f, h] of TEXT_COLUMNS) row[h] = r[f]
    for (const [f, h] of FLAG_COLUMNS) row[h] = r[f] ? 'Yes' : 'No'
    row['Recruiter Names'] = r.contacts.map((c) => c.name).filter(Boolean).join('; ')
    row['Recruiter Emails'] = r.contacts.map((c) => c.email).filter(Boolean).join('; ')
    row['Entry Date'] = r.created_at
    row['Contacts (JSON)'] = r.contacts.length ? JSON.stringify(r.contacts) : ''
    row['Record ID'] = r.id
    return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, guard(v)]))
  })
  const columns = [
    'Company Name', 'Job Role', 'Location', 'Recruiter Names', 'Recruiter Emails', 'Entry Date',
    ...FLAG_COLUMNS.map(([, h]) => h), 'Follow-up Date',
    ...TEXT_COLUMNS.map(([, h]) => h).filter((h) => !['Company Name', 'Job Role', 'Location', 'Follow-up Date'].includes(h)),
    'Contacts (JSON)', 'Record ID',
  ]
  // The BOM makes Excel read the file as UTF-8.
  return '\uFEFF' + Papa.unparse({ fields: columns, data: rows })
}

/** Accepts ISO dates and day-first dates such as 24/12/2026, which is how Excel re-saves them in India. */
export function parseDate(value: string): string | undefined {
  const v = value.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v)
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(v)
  let y: number, m: number, d: number
  if (iso) [y, m, d] = iso.slice(1).map(Number)
  else if (dmy) {
    [d, m, y] = dmy.slice(1).map(Number)
    if (m > 12) [d, m] = [m, d]
  } else return undefined
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined
  return date.toISOString().slice(0, 10)
}

const isYes = (v: string) => /^(yes|y|true|1|x|done|✓|✔)$/i.test(v.trim())

function parseContactsJson(value: string): Contact[] | undefined {
  try {
    const list: unknown = JSON.parse(value)
    if (!Array.isArray(list)) return undefined
    return list.map((c) => {
      const contact = emptyContact()
      for (const f of CONTACT_FIELDS) if (typeof c?.[f] === 'string') contact[f] = c[f]
      return contact
    })
  } catch {
    return undefined
  }
}

export interface CsvImport { records: ImportRecord[]; problems: string[] }

export function csvToRecords(csv: string): CsvImport {
  const { data } = Papa.parse<string[]>(csv.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' })
  const [headers = [], ...rows] = data
  const targets = headers.map((h) => ALIASES[norm(h)])
  if (!targets.includes('company_name')) {
    return { records: [], problems: ['No "Company Name" column found in the first row.'] }
  }
  const records: ImportRecord[] = []
  const problems: string[] = []

  rows.forEach((cells, i) => {
    const line = i + 2
    const record: ImportRecord = {}
    const contact = { name: '', email: '', phone: '' }
    let contacts: Contact[] | undefined
    // Anything without a home is kept with the original text rather than dropped.
    const extra: string[] = []
    cells.forEach((cell, col) => {
      const value = unguard(cell)
      const target = targets[col]
      if (!value.trim()) return
      if (!target) extra.push(`${headers[col]?.trim() || `Column ${col + 1}`}: ${value}`)
      else if (target.startsWith('c:')) contact[target.slice(2) as 'name'] ||= value.trim()
      else if (target === 'contacts') {
        contacts = parseContactsJson(value)
        if (!contacts) extra.push(`Contacts: ${value}`)
      } else if (target === 'id') record.id = value.trim()
      else if (target === 'created_at' || target === 'follow_up_date') {
        const date = parseDate(value)
        if (date) record[target] = target === 'created_at' && /T\d/.test(value) ? value.trim() : target === 'created_at' ? `${date}T12:00:00` : date
        else {
          problems.push(`Row ${line}: could not read ${headers[col]} "${value}".`)
          extra.push(`${headers[col]}: ${value}`)
        }
      } else if (FLAG_COLUMNS.some(([f]) => f === target)) record[target as FlagField] = isYes(value)
      else if (record[target as TextField]) extra.push(`${headers[col]}: ${value}`)
      else record[target as TextField] = value
    })
    if (!record.company_name?.trim()) {
      problems.push(`Row ${line}: skipped, no company name.`)
      return
    }
    record.contacts = contacts ?? splitContacts(contact)
    if (extra.length) record.raw_text = [record.raw_text, ...extra].filter(Boolean).join('\n')
    records.push(record)
  })
  return { records, problems }
}

/** "A; B" names and "a@x; b@x" emails pair up when the counts match; otherwise nothing is guessed. */
function splitContacts({ name, email, phone }: { name: string; email: string; phone: string }): Contact[] {
  if (!name && !email && !phone) return []
  const names = name.split(/\s*[;\n]\s*/).filter(Boolean)
  const emails = email.split(/\s*[;,\n]\s*/).filter(Boolean)
  if (names.length <= 1 && emails.length <= 1) return [{ ...emptyContact(), name, email, phone }]
  if (names.length === emails.length) {
    return names.map((n, i) => ({ ...emptyContact(), name: n, email: emails[i], phone: i ? '' : phone }))
  }
  return [
    ...names.map((n, i) => ({ ...emptyContact(), name: n, phone: i ? '' : phone })),
    ...emails.map((e, i) => ({ ...emptyContact(), email: e, phone: names.length || i ? '' : phone })),
  ]
}
