import assert from 'node:assert/strict'
import test from 'node:test'
import { csvToRecords, parseDate, recordsToCsv } from '../src/lib/csv.ts'
import { emptyContact, type CrmRecord } from '../shared/types.ts'

const record: CrmRecord = {
  id: 'abc', created_at: '2026-12-01T10:00:00.000Z', updated_at: '2026-12-01T10:00:00.000Z',
  company_name: 'Ünï, "Quoted" Ltd', job_role: 'Dev', experience: '3-5 years', location: '', jd_url: '', company_website: '', linkedin_url: '',
  expected_ctc: '', source: 'Naukri', job_description: '=SUM(A1)', other_links: '', raw_text: 'line 1\nline 2, "x"',
  notes: "- first\n- second", follow_up_date: '2026-12-30',
  applied: true, got_call: false, interview: false, rejected: false, follow_up_required: true,
  contacts: [{ ...emptyContact(), name: 'P | Q', phone: '+91 98765 43210' }, { ...emptyContact(), email: 'b@x.com' }],
}

test('export then import loses nothing', () => {
  const csv = recordsToCsv([record])
  assert.ok(csv.includes("'=SUM(A1)"))
  const { records, problems } = csvToRecords(csv)
  const { updated_at: _, ...expected } = record
  assert.deepEqual(problems, [])
  // Empty cells are simply absent.
  for (const [k, v] of Object.entries(expected)) assert.deepEqual(records[0][k as 'id'] ?? '', v, k)
})

test('foreign CSV: aliases, unknown columns kept, bad rows reported', () => {
  const { records, problems } = csvToRecords(
    'Company,Role,Email,Applied,Follow-up Date,Salary\nAcme,Dev,a@x.com,yes,24/12/2026,20L\n,Dev,,,,\nBeta,QA,,no,soon,\n')
  assert.equal(records.length, 2)
  assert.equal(records[0].applied, true)
  assert.equal(records[0].follow_up_date, '2026-12-24')
  assert.equal(records[0].contacts?.[0].email, 'a@x.com')
  assert.equal(records[0].raw_text, 'Salary: 20L')
  assert.equal(records[1].raw_text, 'Follow-up Date: soon')
  assert.equal(problems.length, 2)
  assert.equal(csvToRecords('foo,bar\n1,2').records.length, 0)
})

test('dates', () => {
  assert.equal(parseDate('2026-02-30'), undefined)
  assert.equal(parseDate('5-1-2026'), '2026-01-05')
  assert.equal(parseDate('12/24/2026'), '2026-12-24')
})
