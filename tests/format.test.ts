import assert from 'node:assert/strict'
import test from 'node:test'
import { followUpState, statusPatch, today } from '../src/lib/format.ts'

const at = (t: test.TestContext, now: Date) => t.mock.timers.enable({ apis: ['Date'], now })

test('applying sets the follow-up 48 hours later, and it comes due on that day', (t) => {
  at(t, new Date(2026, 11, 30, 23, 30))
  const patch = statusPatch({ follow_up_date: '' }, 'applied', true)
  assert.deepEqual(patch, { applied: true, follow_up_required: true, follow_up_date: '2027-01-01' })
  const record = { follow_up_required: true, follow_up_date: '2027-01-01' }
  assert.equal(followUpState(record), 'upcoming')
  t.mock.timers.setTime(new Date(2027, 0, 1, 9).getTime())
  assert.equal(followUpState(record), 'today')
  t.mock.timers.setTime(new Date(2027, 0, 2, 9).getTime())
  assert.equal(followUpState(record), 'overdue')
})

test('a planned later date is kept, a past one is replaced', () => {
  assert.equal(statusPatch({ follow_up_date: today(9) }, 'applied', true).follow_up_date, today(9))
  assert.equal(statusPatch({ follow_up_date: '2020-01-01' }, 'applied', true).follow_up_date, today(2))
})

test('clearing Applied takes back only the date it set; other boxes change nothing else', () => {
  assert.deepEqual(statusPatch({ follow_up_date: today(2) }, 'applied', false), { applied: false, follow_up_required: false, follow_up_date: '' })
  assert.deepEqual(statusPatch({ follow_up_date: today(9) }, 'applied', false), { applied: false })
  assert.deepEqual(statusPatch({ follow_up_date: '' }, 'got_call', true), { got_call: true })
})
