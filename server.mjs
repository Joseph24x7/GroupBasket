import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { serve, digest, secret } from './supabase/functions/basket/service.ts'
mkdirSync('.local', { recursive: true })
const sql = new DatabaseSync('.local/pilot.db')
sql.exec(
  'CREATE TABLE IF NOT EXISTS pilot(id INTEGER PRIMARY KEY, version INTEGER NOT NULL, data TEXT); INSERT OR IGNORE INTO pilot VALUES(1,0,NULL)',
)
const store = {
  async read() {
    let r = sql.prepare('SELECT version,data FROM pilot WHERE id=1').get()
    return { version: r.version, data: JSON.parse(r.data) }
  },
  async write(v, data) {
    return (
      sql
        .prepare('UPDATE pilot SET version=version+1,data=? WHERE id=1 AND version=?')
        .run(JSON.stringify(data), v).changes === 1
    )
  },
}
if (!existsSync('.local/admin-key')) writeFileSync('.local/admin-key', secret(), { mode: 0o600 })
const api = serve(store, await digest(readFileSync('.local/admin-key', 'utf8').trim()))
const root = resolve('dist')
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
http
  .createServer(async (req, res) => {
    try {
      let url = new URL(req.url, 'http://localhost')
      if (url.pathname === '/api') {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 12000) {
            res.writeHead(413).end()
            return
          }
        }
        let r = await api(
          new Request(url, {
            method: req.method,
            headers: req.headers,
            body: ['HEAD', 'GET'].includes(req.method) ? undefined : body,
          }),
        )
        res.writeHead(r.status, Object.fromEntries(r.headers))
        res.end(await r.text())
        return
      }
      const path = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
      if (!path.startsWith(root + sep) || !(extname(path) in types)) throw Error()
      const b = readFileSync(path)
      res.writeHead(200, {
        'Content-Type': types[extname(path)],
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(b)
    } catch {
      res.writeHead(404).end()
    }
  })
  .listen(3210, '127.0.0.1', () => console.log('GroupBasket at http://127.0.0.1:3210/'))
