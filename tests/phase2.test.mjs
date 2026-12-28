import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { profileStats, route } from '../src/workflow.ts'
import { relational, migrate } from '../db/store.ts'
import { local } from '../db/local.mjs'
import { start, service, secret, digest, serve } from '../supabase/functions/basket/service.ts'
import { firebase } from '../supabase/functions/basket/identity.ts'
import { register, change, project } from '../supabase/functions/basket/engine.ts'

function database(legacy) {
  const sql = new DatabaseSync(':memory:')
  if (legacy) {
    sql.exec('CREATE TABLE pilot (id INTEGER PRIMARY KEY,version INTEGER NOT NULL,data TEXT)')
    sql.prepare('INSERT INTO pilot VALUES(1,7,?)').run(JSON.stringify(legacy))
  }
  const db = local(sql)
  return { sql, db, store: () => relational(db) }
}
function fixture() {
  const d = start()
  const admin = { id: 'owner', name: 'Admin', role: 'admin', verified: true, blocked: false }
  d.people.push(admin)
  const p = register(d, 'parent', 'Parent')
  const buyer = register(d, 'parent', 'Buyer')
  const merchant = register(d, 'shop', 'Owner', { name: 'Books', area: 'Tambaram', upi: 'merchant@upi' })
  const act = (u, type, data = {}) => change(d, u.id, { type, order: d.orders[0]?.id, ...data })
  act(admin, 'verify', { target: merchant.id, value: true })
  act(merchant, 'product', {
    name: 'Book',
    tiers: [
      { min: 1, price: 40 },
      { min: 2, price: 35 },
    ],
    stock: 10,
  })
  act(p, 'create', {
    title: 'Kit',
    group: '2B',
    pickup: 'Club',
    items: [
      { name: 'Paper', qty: 2 },
      { name: 'Glue', qty: 1 },
    ],
    closes: Date.now() + 60000,
    when: Date.now() + 120000,
  })
  act(p, 'select', { shop: merchant.id, product: d.shops[0].products[0].id })
  act(buyer, 'join')
  act(buyer, 'chat', { text: 'Hello' })
  act(buyer, 'report', { reason: 'Review' })
  return { d, p, buyer, merchant, act }
}
test('migrates a populated v1 row exactly once and retains a frozen recovery copy', async () => {
  const { d, p, buyer, merchant, act } = fixture()
  act(p, 'lock', { total: 2, price: 35 })
  act(merchant, 'accept')
  act(buyer, 'pay', { approve: true, amount: 35, ref: '12345678' })
  d.accounts[await digest(secret())] = buyer.id
  const { store, db, sql } = database(d)
  await Promise.all([migrate(db), migrate(db)])
  const a = store(),
    b = store()
  const first = await a.read(),
    second = await b.read()
  assert.deepEqual(first.data, d)
  assert.equal(first.version, 7)
  change(first.data, merchant.id, {
    type: 'receipt',
    order: d.orders[0].id,
    target: buyer.id,
    ref: '12345678',
    ok: true,
  })
  assert.equal(await a.write(7, first.data), true)
  second.data.people[0].name = 'Stale'
  second.data.orders = []
  assert.equal(await b.write(7, second.data), false)
  assert.deepEqual((await store().read()).data, first.data)
  assert.deepEqual(JSON.parse(sql.prepare('SELECT data FROM pilot_v1_backup').get().data), d)
})
test('migration failure rolls back schema and preserves pilot', async () => {
  const d = start()
  d.accounts.bad = 'orphan'
  const { db, sql } = database(d)
  await assert.rejects(migrate(db))
  assert.equal(sql.prepare('SELECT version FROM pilot').get().version, 7)
  assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='gb_revision'").get().n, 0)
})
test('concurrent updates retry and never replace an unrelated change', async () => {
  const { store } = database()
  const create = (name) => service({ type: 'signup', name, role: 'parent' }, store(), '')
  await Promise.all(['A', 'B', 'C'].map(create))
  assert.deepEqual((await store().read()).data.people.map((p) => p.name).sort(), ['A', 'B', 'C'])
})
test('private parent profile and guarded seller identity', () => {
  const { d, p, merchant, buyer, act } = fixture()
  act(p, 'profile', { phone: '9876543210', school: 'Private', grade: 'Class 2B', name: 'New name' })
  assert.equal(project(d, p.id).profile.school, 'Private')
  for (const id of [buyer.id, merchant.id, 'owner'])
    assert.ok(!JSON.stringify(project(d, id)).includes('Private'))
  assert.throws(() => act(p, 'profile', { name: 'X', photo: 'javascript:unsupported' }))
  assert.throws(() => act(p, 'profile', { name: 'X', phone: '555' }))
  const data = {
    name: 'Owner',
    area: 'Tambaram',
    store: 'Books',
    upi: 'other@upi',
    contact: '9876543210',
  }
  assert.throws(() => act(merchant, 'profile', data), /Finish open orders/)
  act(p, 'cancel')
  act(merchant, 'profile', data)
  assert.equal(merchant.verified, false)
  assert.equal(project(d, p.id).shops.length, 0)
})
test('linking requires both credentials, retires the old key and preserves orders and roles', async () => {
  const { d, p } = fixture()
  const key = secret(),
    admin = secret(),
    hash = await digest(admin)
  d.accounts[await digest(key)] = p.id
  const { store } = database(d)
  const use = (a) => service(a, store(), hash, { verify: async () => ({ uid: 'firebase:test:id' }) })
  await assert.rejects(use({ type: 'link', key }))
  await assert.rejects(use({ type: 'link', key: admin, idToken: 'test' }))
  const linked = await use({ type: 'link', key, idToken: 'test', role: 'admin' })
  assert.equal(linked.view.me.role, 'parent')
  assert.equal(linked.view.orders.length, 1)
  await assert.rejects(use({ type: 'view', key }))
  assert.equal((await use({ type: 'view', idToken: 'test' })).view.me.id, p.id)
  assert.equal((await use({ type: 'view', key: admin })).view.me.role, 'admin')
  await assert.rejects(use({ type: 'signup', role: 'parent', name: 'duplicate', idToken: 'test' }))
})
test('provider rejects wrong projects, revoked or unverified accounts and invalid tokens', async () => {
  const config = JSON.stringify({
    apiKey: 'test',
    appId: 'app',
    projectId: 'test',
    authDomain: 'test.firebaseapp.com',
    google: true,
  })
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    aud: 'test',
    iss: 'https://securetoken.google.com/test',
    sub: 'one',
    exp: now + 600,
    iat: now,
    auth_time: now,
    email: 'test@example.org',
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
  }
  const token = (options) =>
    'header.' +
    Buffer.from(JSON.stringify({ ...claims, ...options })).toString('base64url') +
    '.signature'
  const provider = firebase(config, async () =>
    Response.json({
      users: [{ localId: 'one', email: claims.email, emailVerified: true, validSince: now - 10 }],
    }),
  )
  for (const bad of [
    { aud: 'bad' },
    { sub: 'two' },
    { exp: now - 1 },
    { auth_time: now - 30 },
    { email_verified: false },
  ])
    await assert.rejects(provider.verify(token(bad)))
  await assert.rejects(firebase(config, async () => new Response('', { status: 400 })).verify(token()))
  assert.equal((await provider.verify(token())).uid, 'firebase:test:one')
})
test('savings use the individual price and completed quantities only', () => {
  const { d, p, buyer, merchant } = fixture()
  const order = d.orders[0]
  order.members[1].qty = 2
  order.price = 35
  assert.equal(profileStats(project(d, p.id)).saved, 0)
  order.stage = 'done'
  assert.equal(profileStats(project(d, p.id)).saved, 5)
  assert.equal(profileStats(project(d, buyer.id)).saved, 10)
  assert.equal(profileStats(project(d, merchant.id)).sales, 105)
  assert.equal(route('#profile').page, 'profile')
})
test('server errors do not leak SQL details', async () => {
  const api = serve(
    {
      read() {
        throw Error('sensitive SQL')
      },
    },
    '',
  )
  const res = await api(
    new Request('https://example.org/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'view', key: secret() }),
    }),
  )
  assert.equal(res.status, 503)
  assert.doesNotMatch(await res.text(), /sensitive SQL/)
})
