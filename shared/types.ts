export const SOURCES = ['LinkedIn', 'Naukri', 'Referral', 'Company Website', 'Other'] as const
export const CONTACT_TYPES = ['Recruiter', 'HR', 'Interviewer', 'Hiring Manager', 'Team Member', 'Referral'] as const

export const CONTACT_FIELDS = ['name', 'designation', 'email', 'phone', 'linkedin', 'type'] as const
export type Contact = Record<(typeof CONTACT_FIELDS)[number], string>

/** Free-text columns on a record. */
export const TEXT_FIELDS = [
  'company_name', 'job_role', 'experience', 'location', 'jd_url', 'company_website', 'linkedin_url',
  'expected_ctc', 'source', 'job_description', 'other_links', 'raw_text', 'notes', 'follow_up_date',
] as const
/** Checkbox columns on a record. */
export const FLAG_FIELDS = ['applied', 'got_call', 'interview', 'rejected', 'follow_up_required'] as const
/** Long columns left out of the table listing and loaded only with the full record. */
export const HEAVY_FIELDS = ['job_description', 'raw_text'] as const

export type TextField = (typeof TEXT_FIELDS)[number]
export type FlagField = (typeof FLAG_FIELDS)[number]

export type RecordFields = Record<TextField, string> & Record<FlagField, boolean> & { contacts: Contact[] }
export type CrmRecord = RecordFields & { id: string; created_at: string; updated_at: string }
export type RecordSummary = Omit<CrmRecord, (typeof HEAVY_FIELDS)[number]>
export type RecordInput = Partial<RecordFields>
export type ImportRecord = RecordInput & { id?: string; created_at?: string }

export interface TemplateFields { name: string; subject: string; body: string }
export type Template = TemplateFields & { id: string }

export const PREFERENCE_FIELDS = [
  'job_roles', 'locations', 'min_ctc', 'employment_type', 'work_mode', 'technologies',
] as const
export type Preferences = Record<(typeof PREFERENCE_FIELDS)[number], string>

export interface Backup {
  app: 'mini-crm'
  version: 1
  exported_at: string
  records: CrmRecord[]
  templates: Template[]
  preferences: Preferences
}

export const emptyContact = (): Contact =>
  ({ name: '', designation: '', email: '', phone: '', linkedin: '', type: 'Recruiter' })

/** A contact row counts only if something other than its type is filled in. */
export const isBlankContact = (c: Contact) =>
  CONTACT_FIELDS.every((f) => f === 'type' || !c[f].trim())
