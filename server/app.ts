import { existsSync } from 'node:fs'
import path from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import { InputError, type Store } from './db.ts'

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/

export function createApp(store: Store, distDir: string) {
  const app = express()
  app.disable('x-powered-by')

  // The app has no login, so refuse requests that reach it under any other host name (DNS rebinding).
  app.use((req, res, next) => {
    if (LOCAL_HOST.test(req.headers.host ?? '')) next()
    else res.status(403).json({ error: 'MINI CRM only accepts local requests' })
  })
  app.use('/api', express.json({ limit: '200mb' }))
  // JSON-only writes force a CORS preflight, which stops other websites from posting here.
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'DELETE'].includes(req.method) || req.is('application/json')) next()
    else res.status(415).json({ error: 'Expected JSON' })
  })

  const found = (res: Response, value: unknown) =>
    value ? res.json(value) : res.status(404).json({ error: 'Not found. It may have been deleted.' })

  app.get('/api/records', (_req, res) => { res.json(store.listRecords()) })
  app.post('/api/records', (req, res) => { res.status(201).json(store.createRecord(req.body)) })
  app.post('/api/records/import', (req, res) => { res.json(store.importRecords(req.body)) })
  app.get('/api/records/:id', (req, res) => { found(res, store.getRecord(req.params.id)) })
  app.patch('/api/records/:id', (req, res) => { found(res, store.updateRecord(req.params.id, req.body)) })
  app.delete('/api/records/:id', (req, res) => { found(res, store.deleteRecord(req.params.id)) })

  app.get('/api/templates', (_req, res) => { res.json(store.listTemplates()) })
  app.post('/api/templates', (req, res) => { res.status(201).json(store.createTemplate(req.body)) })
  app.put('/api/templates/:id', (req, res) => { found(res, store.updateTemplate(req.params.id, req.body)) })
  app.delete('/api/templates/:id', (req, res) => { found(res, store.deleteTemplate(req.params.id)) })

  app.get('/api/preferences', (_req, res) => { res.json(store.getPreferences()) })
  app.patch('/api/preferences', (req, res) => { res.json(store.savePreferences(req.body)) })

  app.get('/api/backup', (_req, res) => { res.json(store.backup()) })
  app.post('/api/restore', (req, res) => { res.json(store.restore(req.body)) })

  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Unknown endpoint' }) })

  app.use(express.static(distDir))
  app.get('/', (_req, res) => {
    if (!existsSync(path.join(distDir, 'index.html'))) res.status(503).send('Not built yet. Run "npm run build" first.')
  })

  app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = err instanceof InputError ? 400 : err.status ?? 500
    if (status >= 500) console.error(err)
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server' : err.message })
  })

  return app
}
