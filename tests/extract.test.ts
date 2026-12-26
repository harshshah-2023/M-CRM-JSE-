import assert from 'node:assert/strict'
import test from 'node:test'
import { extract, mergeContacts } from '../src/lib/extract.ts'
import { emptyContact } from '../shared/types.ts'
import { MORE } from './samples/more.ts'
import { misses, SAMPLES } from './samples/samples.ts'

test('labelled text from the spec', () => {
  const r = extract(`Company: ABC Technologies

Role: Python Developer

Location: Mumbai

Recruiter: Priya Sharma

Email: priya@company.com

LinkedIn: https://www.linkedin.com/in/priya-sharma

Job Description:
Build APIs.
Location: hybrid office

Additional Information:
Bring laptop`)
  assert.equal(r.company_name, 'ABC Technologies')
  assert.equal(r.job_role, 'Python Developer')
  assert.equal(r.location, 'Mumbai')
  assert.equal(r.job_description, 'Build APIs.\nLocation: hybrid office')
  assert.deepEqual(r.contacts, [{
    ...emptyContact(), name: 'Priya Sharma', email: 'priya@company.com', linkedin: 'https://www.linkedin.com/in/priya-sharma',
  }])
})

test('placeholder values and unknown text are ignored', () => {
  const r = extract('Recruiter: Priya\nLinkedIn: [Profile URL]\nrandom words here')
  assert.equal(r.contacts.length, 1)
  assert.equal(r.contacts[0].linkedin, '')
  assert.equal(r.company_name, '')
  assert.deepEqual(extract('').contacts, [])
})

test('several emails and links pasted together', () => {
  const r = extract(`Priya Sharma <priya@abc.com>, amit.k@abc.com; noreply@abc.com
https://linkedin.com/in/amit-k, https://www.linkedin.com/jobs/view/123/?ref=x
https://www.naukri.com/job-listings-python-dev-99 https://abc.com/about.`)
  assert.deepEqual(r.contacts.map((c) => c.email).filter(Boolean), ['priya@abc.com', 'amit.k@abc.com'])
  assert.equal(r.contacts[0].name, 'Priya Sharma')
  assert.equal(r.linkedin_url, 'https://www.linkedin.com/jobs/view/123/?ref=x')
  assert.equal(r.jd_url, 'https://www.naukri.com/job-listings-python-dev-99')
  assert.deepEqual(r.other_links, ['https://abc.com/about'])
  assert.equal(r.source, 'LinkedIn')
})

test('LinkedIn job page', () => {
  const r = extract(`Acme Corp logo
Acme Corp
Share
Show more options
Senior Data Engineer
Pune, Maharashtra, India · 2 weeks ago · Over 100 applicants
About the job
We build pipelines.`)
  assert.equal(r.company_name, 'Acme Corp')
  assert.equal(r.job_role, 'Senior Data Engineer')
  assert.equal(r.location, 'Pune, Maharashtra, India')
  assert.equal(r.job_description, 'We build pipelines.')
})

test('Naukri listing', () => {
  const r = extract('Python Developer\nInfosys\n3.6\n41,234 Reviews\n3 - 6 years\nMumbai')
  assert.equal(r.job_role, 'Python Developer')
  assert.equal(r.company_name, 'Infosys')
})

test('recruiter email with signature', () => {
  const r = extract(`Hi,
We are looking for a Python Developer.
Globex is hiring a Backend Engineer in Pune.

Thanks & Regards,
Neha Gupta
HR Manager
+91 98765 43210
neha.gupta@globex.com`)
  assert.equal(r.company_name, 'Globex')
  assert.equal(r.job_role, 'Backend Engineer')
  assert.equal(r.location, 'Pune')
  assert.deepEqual(r.contacts, [{
    ...emptyContact(), name: 'Neha Gupta', designation: 'HR Manager', type: 'HR',
    phone: '+91 98765 43210', email: 'neha.gupta@globex.com',
  }])
})

test('merging keeps manual corrections and avoids duplicates', () => {
  const mine = { ...emptyContact(), name: 'Priya S.', email: 'priya@abc.com' }
  const found = { ...emptyContact(), name: 'Priya Sharma', email: 'PRIYA@abc.com', phone: '9876543210' }
  assert.deepEqual(mergeContacts([mine, emptyContact()], [found]), [{ ...mine, phone: '9876543210' }])
})

test('large paste is fast', () => {
  const started = performance.now()
  extract('Some long line of job text with a-b.c words and 12345 numbers, etc. '.repeat(5000))
  extract('a'.repeat(100_000))
  assert.ok(performance.now() - started < 1500, `${performance.now() - started}ms`)
})

test('messy messages without clear labels', () => {
  const a = extract(`Hi Candidate,

Greetings from Acme Technologies!
We have an opening for the position of Senior Python Developer in Pune / Bangalore.
Share your CV at hr@acmetech.in or call 9876543210`)
  assert.equal(a.company_name, 'Acme Technologies')
  assert.equal(a.job_role, 'Senior Python Developer')
  assert.equal(a.location, 'Pune, Bangalore')
  assert.deepEqual(a.guessed, ['job_role', 'company_name', 'location'])
  assert.equal(a.contacts[0].email, 'hr@acmetech.in')
  assert.equal(a.contacts[0].phone, '9876543210')

  const b = extract('🏢 *Company:* Globex | 📍 Location - Noida | Role: Data Analyst\nneha@gmail.com')
  assert.deepEqual([b.company_name, b.location, b.job_role, b.guessed], ['Globex', 'Noida', 'Data Analyst', []])

  const c = extract('Java Backend Developer\n5+ years, immediate joiners\nMail resume to jobs@blue-orbit.co.in')
  assert.deepEqual([c.company_name, c.job_role], ['Blue Orbit', 'Java Backend Developer'])
})

test('plain prose does not produce wild guesses', () => {
  const r = extract('Call me at home on Monday. We should discuss the plan for next week at the office.\nfriend@gmail.com')
  assert.deepEqual([r.company_name, r.job_role, r.location], ['', '', ''])
})

for (const sample of [...SAMPLES, ...MORE]) {
  test(`sample: ${sample.name}`, () => assert.deepEqual(misses(sample, extract(sample.text)), []))
}

test('experience required', () => {
  const cases: [string, string, boolean][] = [
    ['Experience Required: 3-5 yrs', '3-5 years', false],
    ['💼 Exp : 2 to 4 Years', '2-4 years', false],
    ['Role: Dev | Experience: Fresher', 'Fresher', false],
    ['Python Developer\nInfosys\n3.6\n41,234 Reviews\n3 - 6 years\nMumbai', '3-6 years', false],
    ['Experience\n5+ years', '5+ years', false],
    ['About the job\nYou have at least 4 years of Python.', '4 years', true],
    ['We have 25 years of experience. Needs 2+ years experience in Go.', '2+ years', true],
    ['Total Exp:\nCurrent CTC:', '', false],
    ['Posted 2 years ago. 2 years bond. Call 9876543210', '', false],
    ['Experience with Python is a plus', '', false],
  ]
  for (const [text, want, guessed] of cases) {
    const r = extract(text)
    assert.deepEqual([r.experience, r.guessed.includes('experience')], [want, guessed], text)
  }
})
