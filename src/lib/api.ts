import type {
  Backup, CrmRecord, ImportRecord, Preferences, RecordInput, RecordSummary, Template, TemplateFields,
} from '../../shared/types.ts'

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${url}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Cannot reach MINI CRM. Check that its window is still running.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? 'Cannot reach MINI CRM. Check that its window is still running.')
  return data as T
}

export const api = {
  listRecords: () => call<RecordSummary[]>('GET', '/records'),
  getRecord: (id: string) => call<CrmRecord>('GET', `/records/${id}`),
  createRecord: (r: RecordInput) => call<CrmRecord>('POST', '/records', r),
  updateRecord: (id: string, r: RecordInput) => call<CrmRecord>('PATCH', `/records/${id}`, r),
  deleteRecord: (id: string) => call<true>('DELETE', `/records/${id}`),
  importRecords: (rows: ImportRecord[]) => call<{ added: number; skipped: number }>('POST', '/records/import', rows),
  listTemplates: () => call<Template[]>('GET', '/templates'),
  createTemplate: (t: TemplateFields) => call<Template>('POST', '/templates', t),
  updateTemplate: (id: string, t: TemplateFields) => call<Template>('PUT', `/templates/${id}`, t),
  deleteTemplate: (id: string) => call<true>('DELETE', `/templates/${id}`),
  getPreferences: () => call<Preferences>('GET', '/preferences'),
  savePreferences: (p: Partial<Preferences>) => call<Preferences>('PATCH', '/preferences', p),
  backup: () => call<Backup>('GET', '/backup'),
  restore: (b: unknown) => call<{ records: number; safetyCopy: string | null }>('POST', '/restore', b),
}

export const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))
