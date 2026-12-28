import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { loadOwner } from './owner.mjs'
// The public repository never contains the account key or a live project ID.
const digest = loadOwner()
if (!digest && process.env.REQUIRE_OWNER === '1')
  throw Error('Missing owner digest for production build.')
await build({
  entryPoints: ['worker.ts'],
  outfile: 'dist/_worker.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  define: { OWNER_DIGEST: JSON.stringify(digest) },
})
writeFileSync('dist/_routes.json', JSON.stringify({ version: 1, include: ['/api'], exclude: [] }))
