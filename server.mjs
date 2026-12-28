import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { serve, secret } from './supabase/functions/basket/service.ts'
import { loadOwner } from './owner.mjs'
mkdirSync('.local', { recursive: true })
const sql = new DatabaseSync('.local/pilot.db')
import { relational } from './db/store.ts'
import { local } from './db/local.mjs'
import { firebase } from './supabase/functions/basket/identity.ts'
const database = local(sql)
if (!loadOwner()) writeFileSync('.local/owner-key.txt', secret(), { mode: 0o600, flag: 'wx' })
const owner = loadOwner()
const api = (req) =>
  serve(relational(database), owner, firebase(process.env.FIREBASE_PUBLIC_CONFIG))(req)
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
          if (body.length > 36000) {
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
