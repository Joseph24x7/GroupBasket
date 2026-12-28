import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
export function ownerDigest(raw) {
  const key = raw.trim()
  if (!/^gb_[a-f0-9]{48}$/.test(key))
    throw new Error(
      'Owner file must contain exactly one valid sign-in key. Keep other keys in separate files.',
    )
  return createHash('sha256').update(key).digest('hex')
}
export function loadOwner() {
  const hash = process.env.ADMIN_KEY_HASH?.trim()
  if (hash) {
    if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error('Invalid owner digest.')
    return hash
  }
  const path = existsSync('.local/owner-key.txt') ? '.local/owner-key.txt' : '.local/admin-key'
  return existsSync(path) ? ownerDigest(readFileSync(path, 'utf8')) : ''
}
