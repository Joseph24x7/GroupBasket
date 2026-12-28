import test from 'node:test'
import assert from 'node:assert/strict'
import { ownerDigest } from '../owner.mjs'
import { secret, digest } from '../supabase/functions/basket/service.ts'
test('Admin key loading rejects multiple keys and ignores surrounding whitespace', async () => {
  const key = secret()
  assert.equal(ownerDigest('\uFEFF' + key + '\r\n'), await digest(key))
  assert.throws(() => ownerDigest(key + '\n' + secret()))
  assert.throws(() => ownerDigest(''))
})
