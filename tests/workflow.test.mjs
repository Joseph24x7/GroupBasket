import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, materialProblem, basketStatus, route } from '../src/workflow.ts'

test('Read the example and common numbered lists without dropping quantities', () => {
  const kit = parse(
    'Dear parents, for tomorrow’s art activity please send 5 craft sticks, 2 googly eyes, 1 green sheet, 3 cotton balls and a sunflower print.',
  )
  assert.deepEqual(
    kit.map((x) => x.qty),
    [5, 2, 1, 3, 1],
  )
  assert.equal(kit[4].name, 'Sunflower print')
  assert.deepEqual(
    parse('Dear Parents,\nMaterials required:\n1. 2 x pens\n2) Glue - 3\n• Paper: 5\nThanks'),
    [
      { name: 'Pens', qty: 2 },
      { name: 'Glue', qty: 3 },
      { name: 'Paper', qty: 5 },
    ],
  )
  assert.deepEqual(parse('3 × blue sheets and one ruler.'), [
    { name: 'Blue sheets', qty: 3 },
    { name: 'Ruler', qty: 1 },
  ])
})

test('Long lists and out-of-range values remain visible and correctable', () => {
  const items = parse(Array.from({ length: 31 }, (_, i) => 'Paper ' + i).join(', '))
  assert.equal(items.length, 31)
  assert.match(materialProblem(items), /30/)
  assert.match(materialProblem(parse('999 cotton balls')), /100/)
  assert.match(materialProblem(parse('0 markers')), /100/)
  assert.match(materialProblem([{ name: 'a'.repeat(66), qty: 1 }]), /65/)
  assert.equal(materialProblem(parse('2 markers')), '')
})

test('Order badges and allowed actions change at stock and deadline boundaries', () => {
  const order = {
    stage: 'open',
    closes: 20,
    when: 50,
    shop: 'store',
    capacity: 5,
    members: [{ qty: 4 }],
  }
  const at = (t) => basketStatus(order, true, t)
  assert.equal(at(19).canJoin, true)
  order.members.push({ qty: 1 })
  assert.equal(at(19).canJoin, false)
  assert.equal(at(19).badge, 'Full')
  assert.equal(at(20).badge, 'Joining closed')
  assert.equal(at(20).available, true)
  order.stage = 'pay'
  assert.equal(at(49).available, true)
  assert.equal(at(50).badge, 'Deadline passed')
  assert.equal(at(50).available, false)
  assert.equal(basketStatus(order, false, 40).paused, true)
  order.stage = 'ready'
  assert.equal(at(55).available, true)
  order.stage = 'cancelled'
  assert.equal(basketStatus(order, false, 100).badge, 'Cancelled')
})

test('Private invite and member view links never turn into one another', () => {
  assert.deepEqual(route('#join=abc'), { page: 'abc', invite: 'abc' })
  assert.deepEqual(route('#basket=abc'), { page: 'abc', invite: '' })
  assert.equal(route('#new').page, 'new')
  assert.equal(route('').page, 'orders')
  assert.equal(route('#how').page, 'orders')
})
