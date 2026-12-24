import { spawn } from 'node:child_process'
import path from 'node:path'
import { createApp } from './app.ts'
import { openStore } from './db.ts'

const root = path.resolve(import.meta.dirname, '..')
const port = Number(process.env.PORT ?? 4822)
const url = `http://localhost:${port}`

function openBrowser() {
  if (process.argv.includes('--open') && process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref()
  }
}

const store = openStore(process.env.MINICRM_DB ?? path.join(root, 'data', 'minicrm.db'))
const server = createApp(store, path.join(root, 'dist')).listen(port, '127.0.0.1')

server.on('listening', () => {
  console.log(`MINI CRM is running at ${url}\nKeep this window open while you use it. Press Ctrl+C to stop.`)
  openBrowser()
})
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code !== 'EADDRINUSE') throw err
  console.log(`Port ${port} is already in use. MINI CRM is probably running at ${url}`)
  openBrowser()
  process.exitCode = 1
  store.close()
})
