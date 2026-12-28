import type { Data } from '../supabase/functions/basket/service.ts'
import { start } from '../supabase/functions/basket/service.ts'
import type { Order, Product } from '../supabase/functions/basket/engine.ts'

// Static identifiers only. Each table has one stable key, including positions inside a list.
const userRef = 'TEXT NOT NULL REFERENCES users(id)',
  orderRef = 'TEXT NOT NULL REFERENCES orders(id)'
const tier = { pos: 'INTEGER', min: 'INTEGER', price: 'INTEGER' }
const flag = 'INTEGER NOT NULL CHECK (VALUE IN (0,1))'
export const schema = {
  users: {
    id: 'TEXT',
    pos: 'INTEGER',
    name: 'TEXT',
    role: "TEXT NOT NULL CHECK(role IN ('admin','parent','shop'))",
    blocked: flag,
    verified: flag,
  },
  access_keys: { hash: 'TEXT', userId: userRef },
  identities: { uid: 'TEXT', userId: userRef + ' UNIQUE' },
  profiles: {
    userId: userRef,
    phone: 'TEXT',
    locality: 'TEXT',
    school: 'TEXT',
    grade: 'TEXT',
    photo: 'TEXT',
    address: 'TEXT',
    hours: 'TEXT',
    contact: 'TEXT',
  },
  shops: { id: userRef, pos: 'INTEGER', name: 'TEXT', area: 'TEXT', upi: 'TEXT', verified: flag },
  products: {
    id: 'TEXT',
    shopId: 'TEXT NOT NULL REFERENCES shops(id)',
    pos: 'INTEGER',
    name: 'TEXT',
    stock: 'INTEGER',
  },
  price_tiers: { rowKey: 'TEXT', productId: 'TEXT NOT NULL REFERENCES products(id)', ...tier },
  orders: {
    id: 'TEXT',
    pos: 'INTEGER',
    title: 'TEXT',
    lead: userRef,
    leadName: 'TEXT',
    group: 'TEXT',
    pickup: 'TEXT',
    when: 'INTEGER',
    closes: 'INTEGER',
    shop: 'TEXT',
    listing: 'TEXT',
    stage: 'TEXT',
    price: 'INTEGER',
    capacity: 'INTEGER',
    code: 'TEXT',
    tries: 'INTEGER',
    lockedUntil: 'INTEGER',
  },
  order_items: { rowKey: 'TEXT', orderId: orderRef, pos: 'INTEGER', name: 'TEXT', qty: 'INTEGER' },
  order_prices: { rowKey: 'TEXT', orderId: orderRef, ...tier },
  members: {
    rowKey: 'TEXT',
    orderId: orderRef,
    pos: 'INTEGER',
    id: userRef,
    name: 'TEXT',
    qty: 'INTEGER',
    paid: 'TEXT',
    ref: 'TEXT',
    code: 'TEXT',
    received: flag,
    needsCorrection: 'INTEGER',
  },
  messages: {
    rowKey: 'TEXT',
    orderId: orderRef,
    pos: 'INTEGER',
    author: 'TEXT',
    text: 'TEXT',
    time: 'INTEGER',
  },
  reports: {
    id: 'TEXT',
    pos: 'INTEGER',
    by: userRef,
    order: orderRef,
    reason: 'TEXT',
    done: flag,
    lead: 'TEXT',
    shop: 'TEXT',
  },
  audit_log: { pos: 'INTEGER', event: 'TEXT NOT NULL' },
}
export type Table = keyof typeof schema
export const tables = Object.keys(schema) as Table[]
export const quote = (identifier: string) => '"' + identifier + '"'
export const ddl = [
  'CREATE TABLE IF NOT EXISTS gb_revision(id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,writer TEXT NOT NULL)',
  ...tables.map(
    (t) =>
      'CREATE TABLE IF NOT EXISTS ' +
      t +
      ' (' +
      Object.entries(schema[t])
        .map(
          ([k, type], i) =>
            quote(k) + ' ' + type.replace('VALUE', quote(k)) + (i ? '' : ' PRIMARY KEY NOT NULL'),
        )
        .join(', ') +
      ')',
  ),
  'CREATE INDEX IF NOT EXISTS member_users ON members(id,orderId)',
  'CREATE INDEX IF NOT EXISTS order_shops ON orders(shop,stage)',
  'CREATE INDEX IF NOT EXISTS order_messages ON messages(orderId,pos)',
  'CREATE INDEX IF NOT EXISTS owner_products ON products(shopId,pos)',
]
export type Row = Record<string, any>
export type Rows = Record<Table, Row[]>
export const empty = () => Object.fromEntries(tables.map((t) => [t, []])) as unknown as Rows
export function flatten(data: Data) {
  const rows = empty()
  const add = (t: Table, obj: Row) => {
    const row: Row = {}
    for (const col of Object.keys(schema[t])) {
      const v = obj[col]
      row[col] = typeof v === 'boolean' ? Number(v) : (v ?? null)
    }
    rows[t].push(row)
  }
  data.people.forEach((u, pos) => add('users', { ...u, pos }))
  for (const [hash, userId] of Object.entries(data.accounts)) add('access_keys', { hash, userId })
  for (const [uid, userId] of Object.entries(data.identities || {})) add('identities', { uid, userId })
  for (const [userId, profile] of Object.entries(data.profiles || {}))
    add('profiles', { ...profile, userId })
  data.shops.forEach((s, pos) => {
    add('shops', { ...s, pos })
    s.products.forEach((p, pos) => {
      add('products', { ...p, shopId: s.id, pos })
      p.tiers.forEach((item, pos) =>
        add('price_tiers', { ...item, pos, productId: p.id, rowKey: p.id + ':' + pos }),
      )
    })
  })
  data.orders.forEach((o, pos) => {
    add('orders', { ...o, pos })
    const list = (t: Table, items: Row[]) =>
      items.forEach((item, pos) => add(t, { ...item, orderId: o.id, pos, rowKey: o.id + ':' + pos }))
    list('order_items', o.items)
    list('order_prices', o.tiers)
    list('members', o.members)
    list('messages', o.chat)
  })
  data.reports.forEach((r, pos) => add('reports', { ...r, pos }))
  data.audit.forEach((event, pos) => add('audit_log', { pos, event }))
  return rows
}

export function restore(rows: Rows): Data {
  const data = start()
  function list(t: Table): any[] {
    const flags = ['verified', 'blocked', 'done', 'received', 'needsCorrection']
    return rows[t]
      .slice()
      .sort((a, b) => a.pos - b.pos)
      .map(({ rowKey, pos, ...obj }) => {
        for (const k of Object.keys(obj)) {
          if (obj[k] === null) delete obj[k]
          else if (flags.includes(k)) obj[k] = !!obj[k]
        }
        return obj
      })
  }
  data.people = list('users')
  data.accounts = Object.fromEntries(rows.access_keys.map((r) => [r.hash, r.userId]))
  data.identities = Object.fromEntries(rows.identities.map((r) => [r.uid, r.userId]))
  data.profiles = Object.fromEntries(list('profiles').map(({ userId, ...v }) => [userId, v]))
  data.shops = list('shops').map((s) => ({ ...s, products: [] }))
  const shops = new Map(data.shops.map((s) => [s.id, s]))
  const products = new Map<string, Product>()
  for (const { shopId, ...p } of list('products')) {
    const product = { ...p, tiers: [] } as Product
    products.set(p.id, product)
    shops.get(shopId)!.products.push(product)
  }
  for (const { productId, ...tier } of list('price_tiers'))
    products.get(productId)!.tiers.push(tier as Product['tiers'][number])
  data.orders = list('orders').map((o) => ({ ...o, items: [], members: [], tiers: [], chat: [] }))
  const orders = new Map(data.orders.map((o) => [o.id, o]))
  const children = (table: Table, field: keyof Pick<Order, 'items' | 'members' | 'tiers' | 'chat'>) => {
    for (const { orderId, ...child } of list(table)) (orders.get(orderId)![field] as Row[]).push(child)
  }
  children('order_items', 'items')
  children('members', 'members')
  children('order_prices', 'tiers')
  children('messages', 'chat')
  data.reports = list('reports')
  data.audit = rows.audit_log
    .slice()
    .sort((a, b) => a.pos - b.pos)
    .map((x) => x.event)
  return data
}
