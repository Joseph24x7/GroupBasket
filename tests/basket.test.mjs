import test from 'node:test'
import assert from 'node:assert/strict'
import { service, secret, digest } from '../supabase/functions/basket/service.ts'
import { change, blank, register, project, rate } from '../supabase/functions/basket/engine.ts'
function fixture() {
  const s = blank()
  const user = register(s, 'parent', 'Lead')
  const peer = register(s, 'parent', 'Another')
  const outsider = register(s, 'parent', 'Not invited')
  const sh = register(s, 'shop', 'Test shop', { name: 'Kit store', area: 'Tambaram', upi: 'demo@demo' })
  const admin = { id: 'admin', role: 'admin', name: 'Admin', verified: true, blocked: false }
  s.people.push(admin)
  const act = (p, type, data = {}) => change(s, p.id, { type, order: s.orders[0]?.id, ...data })
  act(user, 'create', {
    title: 'Craft',
    items: [{ name: 'paper', qty: 2 }],
    group: 'Class',
    pickup: 'Hall',
    closes: Date.now() + 60000,
    when: Date.now() + 120000,
  })
  const product = {
    name: 'Kit',
    tiers: [
      { min: 1, price: 100 },
      { min: 2, price: 75 },
    ],
    stock: 10,
  }
  assert.throws(() => act(sh, 'product', product))
  act(admin, 'approve', { target: sh.id, value: true })
  act(sh, 'product', product)
  act(user, 'select', { shop: sh.id, product: s.shops[0].products[0].id })
  act(peer, 'join')
  return { s, user, peer, outsider, sh, admin, act, o: s.orders[0] }
}
test('Membership, tier lock, merchant receipt, reference uniqueness and handover', () => {
  const { s, user, peer, outsider, sh, admin, act, o } = fixture()
  assert.equal(rate(o.tiers, 2), 75)
  assert.throws(() => act(peer, 'join'))
  assert.throws(() => act(outsider, 'chat', { text: 'Hello' }))
  assert.throws(() => act(peer, 'approve', { target: sh.id, value: true }))
  assert.equal(project(s, outsider.id, o.id).orders.length, 0)
  assert.equal(project(s, outsider.id, o.id).invite.pickup, undefined)
  assert.throws(() => act(user, 'lock', { price: 100, total: 1 }))
  act(user, 'lock', { price: 75, total: 2 })
  assert.throws(() => act(peer, 'qty', { qty: 3 }))
  act(sh, 'accept')
  assert.throws(() => act(user, 'pay', { amount: 75, ref: '123456789', approve: false }))
  act(user, 'pay', { amount: 75, ref: '123456789', approve: true })
  assert.throws(() => act(peer, 'pay', { amount: 75, ref: '123456789', approve: true }))
  assert.equal(project(s, peer.id).orders[0].members[0].ref, '')
  assert.throws(() => act(user, 'receipt', { target: user.id, ok: true, ref: '123456789' }))
  act(sh, 'receipt', { target: user.id, ok: true, ref: '123456789' })
  assert.throws(() => act(sh, 'ready'))
  act(peer, 'pay', { amount: 75, ref: '222222222', approve: true })
  act(sh, 'receipt', { target: peer.id, ok: true, ref: '222222222' })
  act(sh, 'ready')
  assert.equal(project(s, sh.id).orders[0].code, '')
  assert.equal(act(sh, 'pickup', { code: 'wrong' }), 'incorrect')
  act(sh, 'pickup', { code: project(s, user.id).orders[0].code })
  assert.equal(project(s, user.id).orders[0].members[1].code, '')
  act(user, 'deliver', { target: peer.id, code: project(s, peer.id).orders[0].members[1].code })
  assert.equal(o.stage, 'done')
  act(peer, 'report', { reason: 'Test issue' })
  act(admin, 'resolve', { target: s.reports[0].id })
  assert.ok(s.reports[0].done)
  act(admin, 'block', { target: peer.id, value: true })
  assert.throws(() => project(s, peer.id))
})
test('Selecting a shop fixes the chat audience and reports identify the relevant accounts', () => {
  const { s, act, user, peer, sh, admin, o } = fixture()
  act(peer, 'chat', { text: 'Pickup time?' })
  const other = register(s, 'shop', 'Other', { name: 'Other store', area: 'Chennai', upi: 'other@demo' })
  act(admin, 'approve', { target: other.id, value: true })
  act(other, 'product', { name: 'New kit', tiers: [{ min: 1, price: 50 }], stock: 100 })
  assert.throws(() => act(user, 'select', { shop: other.id, product: s.shops[1].products[0].id }))
  assert.equal(project(s, other.id).orders.length, 0)
  act(peer, 'report', { reason: 'Please review this listing' })
  const [report] = project(s, admin.id).reports
  assert.equal(report.shop, sh.id)
  assert.equal(report.lead, user.id)
  assert.equal(report.order, o.id)
  assert.equal(project(s, sh.id).reports.length, 0)
})
test('Shop only reconciles after cancellation', () => {
  const { act, user, peer, sh, o } = fixture()
  act(user, 'lock', { price: 75, total: 2 })
  act(sh, 'accept')
  act(peer, 'pay', { amount: 75, ref: '222333444', approve: true })
  act(user, 'cancel')
  assert.throws(() => act(peer, 'refund', { target: peer.id }))
  act(sh, 'refund', { target: peer.id })
  assert.equal(o.members[1].paid, 'refunded')
})
test('Strong private keys, no role escalation and retry on concurrent writes', async () => {
  let v = 0,
    d = null,
    conflict = true
  const db = {
    read: async () => ({ version: v, data: structuredClone(d) }),
    write: async (ver, data) => {
      if (conflict) {
        conflict = false
        return false
      }
      if (ver !== v) return false
      d = data
      v++
      return true
    },
  }
  const key = secret(),
    hash = await digest(key)
  await assert.rejects(service({ type: 'signup', role: 'admin', name: 'X' }, db, hash))
  const r = await service({ type: 'signup', role: 'parent', name: 'A' }, db, hash)
  assert.equal(1, d.people.length)
  assert.ok(!JSON.stringify(d).includes(r.key))
  assert.ok(!r.view.accounts)
  assert.equal((await service({ type: 'view', key: r.key }, db, hash)).view.me.role, 'parent')
  assert.equal((await service({ type: 'view', key }, db, hash)).view.me.role, 'admin')
  await assert.rejects(service({ type: 'view', key: secret() }, db, hash))
})

test('Invitations show remaining stock and never advertise an unreachable price', () => {
  const { s, act, outsider, peer, o } = fixture()
  o.capacity = 2
  const invite = project(s, outsider.id, o.id).invite
  assert.equal(invite.remaining, 0)
  assert.equal(invite.cost, 0)
  assert.equal(invite.shopName, 'Kit store')
  assert.equal(invite.when, o.when)
  assert.equal(invite.pickup, undefined)
  assert.throws(() => act(outsider, 'join'))
  act(peer, 'qty', { qty: 0 })
  assert.equal(project(s, outsider.id, o.id).invite.remaining, 1)
  act(outsider, 'join')
  assert.equal(project(s, outsider.id, o.id).invite, undefined)
})

test('Joining can close before a lead chooses a shop, without reopening quantities', () => {
  const { s, user, peer, sh, outsider, o, act } = fixture()
  const second = act(user, 'create', {
    title: 'Second',
    items: o.items,
    group: o.group,
    pickup: 'Hall',
    closes: o.closes,
    when: o.when,
  })
  const late = (p, type, attrs = {}) => change(s, p.id, { type, order: second, ...attrs }, o.closes + 1)
  assert.throws(() => late(outsider, 'join'))
  assert.throws(() => late(user, 'qty', { qty: 2 }))
  late(user, 'select', { shop: sh.id, product: s.shops[0].products[0].id })
  assert.equal(s.orders[0].listing, 'Kit')
  late(user, 'lock', { price: 100, total: 1 })
  assert.throws(() => change(s, sh.id, { type: 'accept', order: second }, o.when))
  assert.throws(() => late(peer, 'chat', { text: 'Hi' }))
})

test('Editing a product by ID renames it and protects other listings and existing orders', () => {
  const { s, sh, act, o } = fixture()
  const store = s.shops[0],
    [first] = store.products
  const item = {
    name: 'Revised',
    stock: 5,
    tiers: [
      { min: 1, price: 125 },
      { min: 3, price: 105 },
    ],
  }
  act(sh, 'product', { ...item, target: first.id })
  assert.equal(store.products.length, 1)
  assert.equal(store.products[0].name, 'Revised')
  assert.equal(rate(o.tiers, 2), 75)
  assert.equal(o.listing, 'Kit')
  assert.throws(() => act(sh, 'product', { ...item, target: first.id }))
  act(sh, 'product', { ...item, name: 'Another' })
  assert.throws(() => act(sh, 'product', { ...item, name: 'another', target: store.products[0].id }))
  assert.throws(() => act(sh, 'product', { ...item, name: 'Too few', stock: 2 }))
  assert.equal(store.products.length, 2)
})

test('Revoking shop verification pauses access, new joins and payment until restored', () => {
  const { s, act, sh, admin, user, outsider, o } = fixture()
  act(admin, 'verify', { target: sh.id, value: false })
  assert.equal(project(s, sh.id).orders.length, 0)
  assert.throws(() => act(sh, 'chat', { text: 'Hello' }))
  assert.throws(() => act(outsider, 'join'))
  assert.equal(project(s, outsider.id, o.id).invite, undefined)
  assert.throws(() => act(user, 'lock', { price: 75, total: 2 }))
  act(admin, 'verify', { target: sh.id, value: true })
  act(user, 'lock', { price: 75, total: 2 })
  act(sh, 'accept')
  act(admin, 'block', { target: user.id, value: true })
  assert.throws(() => act(sh, 'ready'))
  assert.equal(project(s, o.members[1].id).orders[0].leadUnavailable, true)
  assert.equal(project(s, o.members[1].id).shops[0].upi, '')
  assert.throws(() => act(o.members[1], 'pay', { amount: 75, ref: '123456789', approve: true }))
})

test('A rejected reference needs correction, not a second payment', () => {
  const { act, user, peer, sh, o, s } = fixture()
  act(user, 'lock', { price: 75, total: 2 })
  act(sh, 'accept')
  act(peer, 'pay', { amount: 75, ref: 'abcd1234', approve: true })
  act(sh, 'receipt', { target: peer.id, ref: 'ABCD1234', ok: false })
  assert.equal(o.members[1].needsCorrection, true)
  assert.equal(o.members[1].ref, '')
  act(peer, 'pay', { amount: 75, ref: 'xyz12345', approve: true })
  assert.equal(o.members[1].needsCorrection, false)
  assert.equal(project(s, user.id).orders[0].members[1].ref, '')
  assert.throws(() =>
    change(s, user.id, { type: 'pay', order: o.id, amount: 75, ref: 'abcdef12', approve: true }, o.when),
  )
})

test('Handover rate limits persist and a completed delivery cannot be replayed', () => {
  const { s, act, sh, o, user, peer } = fixture()
  o.stage = 'ready'
  for (let i = 0; i < 5; i++) assert.equal(act(sh, 'pickup', { code: 'wrong' }), 'incorrect')
  assert.throws(() => act(sh, 'pickup', { code: o.code }), /five minutes/)
  change(s, sh.id, { type: 'pickup', order: o.id, code: o.code }, o.lockedUntil + 1)
  const deliver = () =>
    change(
      s,
      user.id,
      { type: 'deliver', order: o.id, target: peer.id, code: o.members[1].code },
      o.lockedUntil + 2,
    )
  deliver()
  assert.equal(o.stage, 'done')
  assert.throws(deliver)
})
