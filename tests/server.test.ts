import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { createApp } from '../server/app.ts'
import { openStore } from '../server/db.ts'

async function run(file: string, fn: (call: (method: string, url: string, body?: unknown) => Promise<{ status: number; data: any }>, port: number) => Promise<void>) {
  const store = openStore(file)
  const server = createApp(store, 'does-not-exist').listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const { port } = server.address() as AddressInfo
  try {
    await fn(async (method, url, body) => {
      const res = await fetch(`http://127.0.0.1:${port}/api${url}`, {
        method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
      })
      return { status: res.status, data: await res.json() }
    }, port)
  } finally {
    server.closeAllConnections()
    await new Promise((r) => server.close(r))
    store.close()
  }
}

test('data survives a restart; edit updates in place; delete removes contacts', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'minicrm-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'test.db')
  const raw = '  pasted\n\ttext  \n'
  let id = ''
  await run(file, async (call) => {
    const { status, data } = await call('POST', '/records', {
      company_name: ' Acme ', raw_text: raw, contacts: [{ name: 'P', email: 'p@x.com' }, { name: '' }, { name: 'Q' }],
    })
    assert.equal(status, 201)
    id = data.id
    assert.equal(data.company_name, 'Acme')
    assert.equal(data.contacts.length, 2)
    await call('PATCH', `/records/${id}`, { applied: true })
  })
  await run(file, async (call) => {
    const { data } = await call('GET', `/records/${id}`)
    assert.equal(data.applied, true)
    assert.equal(data.raw_text, raw)
    assert.deepEqual(data.contacts.map((c: any) => c.name), ['P', 'Q'])
    assert.equal((await call('GET', '/templates')).data.length, 6)

    await call('PATCH', `/records/${id}`, { job_role: 'Dev', contacts: [{ name: 'R' }] })
    const list = (await call('GET', '/records')).data
    assert.equal(list.length, 1)
    assert.equal(list[0].job_role, 'Dev')
    assert.equal(list[0].applied, true)
    assert.equal('raw_text' in list[0], false)
    assert.deepEqual(list[0].contacts.map((c: any) => c.name), ['R'])

    assert.equal((await call('DELETE', `/records/${id}`)).status, 200)
    assert.equal((await call('GET', `/records/${id}`)).status, 404)
    assert.equal((await call('PATCH', `/records/${id}`, { applied: false })).status, 404)
  })
  const db = new DatabaseSync(file)
  assert.equal(db.prepare('SELECT count(*) n FROM contacts').get()!.n, 0)
  db.close()
})

test('import is all-or-nothing and never overwrites', () => run(':memory:', async (call) => {
  const row = { id: 'x1', company_name: 'Acme', created_at: '2026-01-02T00:00:00Z' }
  assert.deepEqual((await call('POST', '/records/import', [row, { company_name: 'B' }])).data, { added: 2, skipped: 0 })
  assert.deepEqual((await call('POST', '/records/import', [{ ...row, company_name: 'Changed' }])).data, { added: 0, skipped: 1 })
  assert.equal((await call('GET', '/records/x1')).data.company_name, 'Acme')
  assert.equal((await call('POST', '/records/import', [{ company_name: 'C' }, { company_name: '' }])).status, 400)
  assert.equal((await call('GET', '/records')).data.length, 2)
}))

test('backup and restore round trip, with a safety copy', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'minicrm-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  await run(path.join(dir, 'a.db'), async (call) => {
    await call('POST', '/records', { company_name: 'One', contacts: [{ email: 'a@x.com' }] })
    await call('POST', '/records', { company_name: 'Two' })
    await call('PATCH', '/preferences', { job_roles: 'Python' })
    const { data: backup } = await call('GET', '/backup')
    await call('POST', '/records', { company_name: 'Three' })
    assert.equal((await call('POST', '/restore', { app: 'other' })).status, 400)
    assert.equal((await call('POST', '/restore', { ...backup, records: [{ company_name: '' }] })).status, 400)
    assert.equal((await call('GET', '/records')).data.length, 3, 'failed restore changes nothing')
    assert.equal((await call('POST', '/restore', backup)).data.records, 2)
    const { exported_at: _a, ...before } = backup
    const { exported_at: _b, ...after } = (await call('GET', '/backup')).data
    assert.deepEqual(after, before)
    assert.ok(readdirSync(path.join(dir, 'backups')).length >= 1)
  })
})

test('bad input and foreign origins are refused', () => run(':memory:', async (call, port) => {
  assert.equal((await call('POST', '/records', { job_role: 'x' })).status, 400)
  assert.equal((await call('POST', '/records', { company_name: 'x', applied: 'yes' })).status, 400)
  assert.equal((await call('POST', '/records', { company_name: 'x', follow_up_date: 'soon' })).status, 400)
  const form = await fetch(`http://127.0.0.1:${port}/api/records`, { method: 'POST', body: '{"company_name":"x"}' })
  assert.equal(form.status, 415)
  const status = await new Promise((resolve, reject) => {
    request({ port, host: '127.0.0.1', path: '/api/records', headers: { host: 'evil.example' } }, (r) => { r.resume(); resolve(r.statusCode) })
      .on('error', reject).end()
  })
  assert.equal(status, 403)
}))

test('a database from before the experience field is upgraded without losing records', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'minicrm-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'old.db')
  const store = openStore(file)
  store.createRecord({ company_name: 'Old', applied: true })
  store.close()
  const db = new DatabaseSync(file)
  db.exec('ALTER TABLE records DROP COLUMN experience; PRAGMA user_version = 1')
  db.close()
  await run(file, async (call) => {
    const [old] = (await call('GET', '/records')).data
    assert.deepEqual([old.company_name, old.applied, old.experience], ['Old', true, ''])
    assert.equal((await call('PATCH', `/records/${old.id}`, { experience: '3-5 years' })).data.experience, '3-5 years')
  })
})
