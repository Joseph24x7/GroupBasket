import { build } from 'esbuild'
import { writeFileSync, existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
// The public repository never contains the account key or a live project ID.
const path = '.local/admin-key'
const digest = existsSync(path)
  ? createHash('sha256').update(readFileSync(path, 'utf8').trim()).digest('hex')
  : ''
await build({
  entryPoints: ['worker.ts'],
  outfile: 'dist/_worker.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  define: { OWNER_DIGEST: JSON.stringify(digest) },
})
writeFileSync('dist/_routes.json', JSON.stringify({ version: 1, include: ['/api'], exclude: [] }))
