import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import {
  CONTACT_FIELDS, FLAG_FIELDS, HEAVY_FIELDS, PREFERENCE_FIELDS, TEXT_FIELDS, emptyContact, isBlankContact,
  type Backup, type Contact, type CrmRecord, type ImportRecord, type Preferences, type RecordInput,
  type RecordSummary, type Template, type TemplateFields,
} from '../shared/types.ts'
import { DEFAULT_TEMPLATES } from './seed.ts'

export class InputError extends Error {}

type Row = Record<string, SQLInputValue>

const SCHEMA = `
  CREATE TABLE records (
    id TEXT PRIMARY KEY,
    ${TEXT_FIELDS.map((f) => `${f} TEXT NOT NULL DEFAULT ''`).join(',\n    ')},
    ${FLAG_FIELDS.map((f) => `${f} INTEGER NOT NULL DEFAULT 0`).join(',\n    ')},
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE contacts (
    id INTEGER PRIMARY KEY,
    record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    ${CONTACT_FIELDS.map((f) => `${f} TEXT NOT NULL DEFAULT ''`).join(',\n    ')}
  );
  CREATE INDEX contacts_record ON contacts(record_id, position);
  CREATE TABLE email_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE search_preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    ${PREFERENCE_FIELDS.map((f) => `${f} TEXT NOT NULL DEFAULT ''`).join(',\n    ')}
  );
  INSERT INTO search_preferences (id) VALUES (1);
`

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function text(value: unknown, field: string): string {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'string') throw new InputError(`${field} must be text`)
  return value
}

/** Keep only known columns, checking types. Absent fields stay absent so updates can be partial. */
function cleanFields(input: unknown): Row {
  if (!isObject(input)) throw new InputError('Expected an object')
  const out: Row = {}
  for (const f of TEXT_FIELDS) {
    // Pasted text is stored exactly as given; everything else is trimmed.
    if (f in input) out[f] = f === 'raw_text' ? text(input[f], f) : text(input[f], f).trim()
  }
  for (const f of FLAG_FIELDS) {
    if (!(f in input)) continue
    if (typeof input[f] !== 'boolean') throw new InputError(`${f} must be true or false`)
    out[f] = input[f] ? 1 : 0
  }
  if ('company_name' in out && !out.company_name) throw new InputError('Company name is required')
  if (out.follow_up_date && !/^\d{4}-\d{2}-\d{2}$/.test(String(out.follow_up_date))) {
    throw new InputError('Follow-up date must be YYYY-MM-DD')
  }
  return out
}

function cleanContacts(input: unknown): Contact[] {
  if (!Array.isArray(input)) throw new InputError('contacts must be a list')
  return input
    .map((c) => {
      if (!isObject(c)) throw new InputError('Invalid contact')
      const contact = emptyContact()
      for (const f of CONTACT_FIELDS) if (f in c) contact[f] = text(c[f], f).trim()
      return contact
    })
    .filter((c) => !isBlankContact(c))
}

function timestamp(value: unknown): string | undefined {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return undefined
  return new Date(value).toISOString()
}

export function openStore(file: string) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON')

  function transaction<T>(fn: () => T): T {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }

  const insertRow = (table: string, row: Row) => {
    const cols = Object.keys(row)
    db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
      .run(...Object.values(row))
  }
  const updateRow = (table: string, id: SQLInputValue, row: Row) => {
    const cols = Object.keys(row)
    return db.prepare(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
      .run(...Object.values(row), id).changes
  }
  const insertContacts = (recordId: string, contacts: Contact[]) =>
    contacts.forEach((c, position) => insertRow('contacts', { record_id: recordId, position, ...c }))

  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  if (user_version === 0) {
    transaction(() => {
      db.exec(SCHEMA)
      for (const t of DEFAULT_TEMPLATES) insertRow('email_templates', { id: randomUUID(), ...t })
      db.exec('PRAGMA user_version = 2')
    })
  } else if (user_version === 1) {
    transaction(() => {
      db.exec("ALTER TABLE records ADD COLUMN experience TEXT NOT NULL DEFAULT ''")
      db.exec('PRAGMA user_version = 2')
    })
  }

  const summaryColumns = ['id', ...TEXT_FIELDS, ...FLAG_FIELDS, 'created_at', 'updated_at']
    .filter((c) => !(HEAVY_FIELDS as readonly string[]).includes(c)).join(', ')

  function readRecords(columns: string, id?: string): CrmRecord[] {
    const where = (col: string) => (id === undefined ? '' : `WHERE ${col} = ?`)
    const args = id === undefined ? [] : [id]
    const byRecord = new Map<unknown, Contact[]>()
    const contacts = db.prepare(
      `SELECT record_id, ${CONTACT_FIELDS.join(', ')} FROM contacts ${where('record_id')} ORDER BY record_id, position`,
    ).all(...args)
    for (const { record_id, ...c } of contacts) {
      const list = byRecord.get(record_id)
      if (list) list.push(c as Contact)
      else byRecord.set(record_id, [c as Contact])
    }
    return db.prepare(`SELECT ${columns} FROM records ${where('id')} ORDER BY created_at DESC, rowid DESC`).all(...args)
      .map((row) => ({
        ...row,
        ...Object.fromEntries(FLAG_FIELDS.map((f) => [f, row[f] === 1])),
        contacts: byRecord.get(row.id) ?? [],
      }) as unknown as CrmRecord)
  }

  const getRecord = (id: string): CrmRecord | undefined => readRecords('*', id)[0]

  function insertRecord(input: ImportRecord, id: string = randomUUID(), createdAt?: string, updatedAt?: string) {
    const fields = cleanFields(input)
    if (!fields.company_name) throw new InputError('Company name is required')
    const now = new Date().toISOString()
    insertRow('records', { id, ...fields, created_at: createdAt ?? now, updated_at: updatedAt ?? now })
    insertContacts(id, cleanContacts(input.contacts ?? []))
    return id
  }

  function cleanTemplate(input: unknown): TemplateFields {
    if (!isObject(input)) throw new InputError('Expected an object')
    const name = text(input.name, 'name').trim()
    if (!name) throw new InputError('Template name is required')
    return { name, subject: text(input.subject, 'subject'), body: text(input.body, 'body') }
  }

  function savePreferences(input: unknown): Preferences {
    if (!isObject(input)) throw new InputError('Expected an object')
    const row: Row = {}
    for (const f of PREFERENCE_FIELDS) if (f in input) row[f] = text(input[f], f)
    if (Object.keys(row).length) updateRow('search_preferences', 1, row)
    return getPreferences()
  }
  const getPreferences = () =>
    db.prepare(`SELECT ${PREFERENCE_FIELDS.join(', ')} FROM search_preferences WHERE id = 1`).get() as Preferences
  const listTemplates = () =>
    db.prepare('SELECT id, name, subject, body FROM email_templates ORDER BY rowid').all() as unknown as Template[]

  return {
    listRecords: (): RecordSummary[] => readRecords(summaryColumns),
    getRecord,
    createRecord: (input: RecordInput) => getRecord(transaction(() => insertRecord(input)))!,

    updateRecord(id: string, input: RecordInput): CrmRecord | undefined {
      const fields = cleanFields(input)
      const contacts = input.contacts === undefined ? undefined : cleanContacts(input.contacts)
      transaction(() => {
        const found = updateRow('records', id, { ...fields, updated_at: new Date().toISOString() })
        if (found && contacts) {
          db.prepare('DELETE FROM contacts WHERE record_id = ?').run(id)
          insertContacts(id, contacts)
        }
      })
      return getRecord(id)
    },

    deleteRecord: (id: string) => db.prepare('DELETE FROM records WHERE id = ?').run(id).changes > 0,

    /** Adds rows; a row whose id already exists is skipped, never overwritten. All or nothing. */
    importRecords(rows: unknown): { added: number; skipped: number } {
      if (!Array.isArray(rows)) throw new InputError('Expected a list of records')
      return transaction(() => {
        const exists = db.prepare('SELECT 1 FROM records WHERE id = ?')
        let added = 0
        for (const row of rows) {
          if (!isObject(row)) throw new InputError('Invalid record')
          const id = text(row.id, 'id').trim() || randomUUID()
          if (exists.get(id)) continue
          insertRecord(row as ImportRecord, id, timestamp(row.created_at))
          added++
        }
        return { added, skipped: rows.length - added }
      })
    },

    listTemplates,
    createTemplate(input: unknown): Template {
      const template = { id: randomUUID(), ...cleanTemplate(input) }
      insertRow('email_templates', template)
      return template
    },
    updateTemplate(id: string, input: unknown): Template | undefined {
      const fields = cleanTemplate(input)
      return updateRow('email_templates', id, { ...fields }) ? { id, ...fields } : undefined
    },
    deleteTemplate: (id: string) => db.prepare('DELETE FROM email_templates WHERE id = ?').run(id).changes > 0,

    getPreferences,
    savePreferences,

    backup: (): Backup => ({
      app: 'mini-crm',
      version: 1,
      exported_at: new Date().toISOString(),
      records: readRecords('*'),
      templates: listTemplates(),
      preferences: getPreferences(),
    }),

    /** Replaces everything with the backup. The current database is copied aside first. */
    restore(input: unknown): { records: number; safetyCopy: string | null } {
      if (!isObject(input) || input.app !== 'mini-crm' || input.version !== 1
        || !Array.isArray(input.records) || !Array.isArray(input.templates) || !isObject(input.preferences)) {
        throw new InputError('This is not a MINI CRM backup file')
      }
      const { records, templates, preferences } = input as unknown as Backup
      let safetyCopy: string | null = null
      if (file !== ':memory:') {
        const dir = path.join(path.dirname(file), 'backups')
        mkdirSync(dir, { recursive: true })
        safetyCopy = path.join(dir, `before-restore-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
        db.prepare('VACUUM INTO ?').run(safetyCopy)
      }
      transaction(() => {
        db.exec('DELETE FROM records; DELETE FROM email_templates;')
        // Backups list newest first; insert oldest first so ties keep their order.
        for (const r of [...records].reverse()) {
          insertRecord(r, text(r.id, 'id') || randomUUID(), timestamp(r.created_at), timestamp(r.updated_at))
        }
        for (const t of templates) insertRow('email_templates', { id: text(t.id, 'id') || randomUUID(), ...cleanTemplate(t) })
        savePreferences(preferences)
      })
      return { records: records.length, safetyCopy }
    },

    close: () => db.close(),
  }
}

export type Store = ReturnType<typeof openStore>
