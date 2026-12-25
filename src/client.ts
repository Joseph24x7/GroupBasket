import {
  change,
  project,
  register,
  type Action,
  type Item,
} from '../supabase/functions/basket/engine.ts'
import { start, type Data } from '../supabase/functions/basket/service.ts'

export const example =
  'Dear parents, for tomorrow’s art activity please send 5 craft sticks, 2 googly eyes, 1 green sheet, 3 cotton balls and a sunflower print.'
export const sample = [
  { name: 'Craft sticks', qty: 5 },
  { name: 'Googly eyes', qty: 2 },
  { name: 'Green sheet', qty: 1 },
  { name: 'Cotton balls', qty: 3 },
  { name: 'Sunflower print', qty: 1 },
]
export const priceList = [
  { min: 1, price: 95 },
  { min: 5, price: 79 },
  { min: 10, price: 69 },
  { min: 20, price: 59 },
]
const endpoint = import.meta.env.VITE_BASKET_API || './api'
export const preview = import.meta.env.VITE_PREVIEW === 'true'
export function parse(text: string): Item[] {
  const s = text
    .replace(/[.?!]+$/, '')
    .replace(
      /^[\s\S]*?(?:\b(?:bring|send|provide|need|materials|items)\b(?:\s+the following)?|:)[ :\-]*/i,
      '',
    )
  const words: Record<string, number> = {
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  }
  return s
    .split(/[,;\n•]+|\s+and\s+/i)
    .map((x) => x.trim().replace(/^(?:[-*]|\d+[.)])\s*/, ''))
    .filter(Boolean)
    .map((x) => {
      const m = x.match(
        /^(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:x\s+|×\s*|\s+)(.+)$/i,
      )
      const name = (m ? m[2] : x).trim()
      return {
        name: name.charAt(0).toUpperCase() + name.slice(1),
        qty: m ? words[m[1].toLowerCase()] || Number(m[1]) : 1,
      }
    })
    .slice(0, 30)
}
export const dateInput = (time: number) => new Date(time + 330 * 60000).toISOString().slice(0, 16)
export const time = (value: number) =>
  new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
export const money = (value: number) => '₹' + value.toLocaleString('en-IN')
function demo() {
  const s = start()
  const admin = {
    id: 'admin',
    name: 'Demo admin',
    role: 'admin' as const,
    verified: true,
    blocked: false,
  }
  s.people.push(admin)
  const sh = register(s, 'shop', 'Kavi', {
    name: 'Kavi Stationery',
    area: 'East Tambaram',
    upi: 'demo@example',
  })
  change(s, 'admin', { type: 'approve', target: sh.id, value: true })
  change(s, sh.id, { type: 'product', name: 'Sunflower kit', stock: 40, tiers: priceList })
  const lead = register(s, 'parent', 'Meera')
  const oid = change(s, lead.id, {
    type: 'create',
    title: 'Sunflower kit',
    group: 'Class 2B',
    items: sample,
    closes: Date.now() + 3600000 * 6,
    when: Date.parse(dateInput(Date.now() + 86400000).slice(0, 10) + 'T15:30:00+05:30'),
    pickup: 'Clubhouse entrance',
  })
  change(s, lead.id, { type: 'select', shop: sh.id, order: oid, product: s.shops[0].products[0].id })
  const parent = register(s, 'parent', 'Arun')
  change(s, parent.id, { type: 'join', order: oid })
  register(s, 'parent', 'Priya')
  change(s, lead.id, {
    type: 'chat',
    order: oid,
    text: 'I’ll collect all the kits from the shop. See you at the clubhouse!',
  })
  register(s, 'shop', 'Asha', { name: 'Paper & Pen', area: 'Selaiyur', upi: 'example@example' })
  return s
}
export function demoState(): Data {
  const data = localStorage.getItem('gb:example:1')
  if (data) return JSON.parse(data)
  const d = demo()
  localStorage.setItem('gb:example:1', JSON.stringify(d))
  return d
}
export function resetDemo() {
  localStorage.removeItem('gb:example:1')
  sessionStorage.removeItem('gb:demo')
  location.hash = ''
  location.reload()
}
export async function send(a: Action, token: string, isDemo: boolean) {
  if (isDemo) {
    const d = demoState()
    const result = a.type === 'view' ? undefined : change(d, token, a)
    const invitation = d.orders.find(
      (order) =>
        order.stage === 'open' &&
        order.closes > Date.now() &&
        !order.members.some((member) => member.id === token),
    )
    const view = project(d, token, invitation?.id)
    if (a.type !== 'view') localStorage.setItem('gb:example:1', JSON.stringify(d))
    return { view, result, key: '' }
  }
  if (preview) throw Error('This preview uses sample accounts only.')
  const res = await fetch(endpoint, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...a, key: token }),
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('The shared server is unavailable. Try again later.')
  const data = await res.json()
  if (!res.ok) throw Error(data.error || 'Please try again.')
  return data
}
