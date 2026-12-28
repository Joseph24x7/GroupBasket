export type Item = { name: string; qty: number }
export type Price = { min: number; price: number }
export type Person = {
  id: string
  name: string
  role: 'parent' | 'shop' | 'admin'
  blocked: boolean
  verified: boolean
}
export type Shop = {
  id: string
  name: string
  area: string
  upi: string
  details?: Pick<Profile, 'address' | 'hours' | 'contact' | 'photo'>
  verified: boolean
  products: Product[]
}
export type Product = { id: string; name: string; tiers: Price[]; stock: number }
export type Member = {
  id: string
  name: string
  qty: number
  paid: 'pending' | 'submitted' | 'verified' | 'refunded'
  ref: string
  code: string
  received: boolean
  needsCorrection?: boolean
}
export type Message = { author: string; text: string; time: number }
export type Order = {
  id: string
  title: string
  lead: string
  leadName: string
  group: string
  pickup: string
  when: number
  closes: number
  items: Item[]
  shop: string
  listing?: string
  leadUnavailable?: boolean
  stage: 'open' | 'review' | 'pay' | 'packing' | 'ready' | 'collected' | 'done' | 'cancelled'
  tiers: Price[]
  price: number
  capacity: number
  code: string
  members: Member[]
  chat: Message[]
  tries: number
  lockedUntil: number
}
type Ticket = {
  id: string
  by: string
  order: string
  reason: string
  done: boolean
  lead?: string
  shop?: string
}
export type Profile = {
  phone: string
  locality: string
  school: string
  grade: string
  photo: string
  address: string
  hours: string
  contact: string
}
export type State = {
  profiles?: Record<string, Profile>
  people: Person[]
  shops: Shop[]
  orders: Order[]
  reports: Ticket[]
  audit: string[]
}
export type View = State & {
  profile?: Profile
  linked?: boolean
  me: Person
  invite?: Pick<Order, 'title' | 'group' | 'id' | 'stage' | 'closes' | 'items' | 'leadName'> & {
    count: number
    cost: number
    remaining: number
    when: number
    shopName?: string
  }
}
export function blank(): State {
  return { people: [], shops: [], orders: [], reports: [], audit: [] }
}
export type Action = { type: string; [key: string]: any }
export class ValidationError extends Error {}
export function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new ValidationError(reason)
}
const id = () => crypto.randomUUID()
function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (x) => x.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}
function field(v: unknown, n = 80) {
  check(
    typeof v === 'string' && v.trim().length > 0 && v.length <= n,
    'Complete all required fields within their length limits.',
  )
  return v.trim()
}
function num(v: unknown, limit = 1000) {
  check(
    typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= limit,
    'Enter a positive whole number up to ' + limit + '.',
  )
  return v
}
function prices(t: Price[]) {
  check(Array.isArray(t) && t.length > 0 && t.length <= 6, 'Add between one and six prices.')
  return t.map(({ min, price }, i) => {
    check(
      i ? min > t[i - 1].min && price < t[i - 1].price : min === 1,
      'Start at one kit. Increase quantities and lower each bulk price.',
    )
    return { min: num(min, 200), price: num(price, 10000) }
  })
}
export function kitCount(o: Order) {
  return o.members.reduce((a, m) => a + m.qty, 0)
}
export function rate(t: Price[], qty: number) {
  return t.filter((x) => x.min <= qty).at(-1)?.price || 0
}
function member(p: Person, qty: number): Member {
  return {
    id: p.id,
    name: p.name,
    qty: num(qty, 10),
    paid: 'pending',
    ref: '',
    received: false,
    code: code(),
  }
}
export function register(
  s: State,
  role: 'parent' | 'shop',
  name: string,
  shop?: { name: string; area: string; upi: string },
) {
  check(role === 'parent' || role === 'shop', 'Choose a parent or shop account.')
  const p: Person = { id: id(), name: field(name, 42), role, blocked: false, verified: false }
  if (role === 'shop') {
    check(
      shop && typeof shop.upi === 'string' && /^[a-z0-9._-]{2,100}@[a-z0-9.-]{2,50}$/i.test(shop.upi),
      'Enter the shop’s merchant UPI address.',
    )
    s.shops.push({
      id: p.id,
      name: field(shop.name),
      area: field(shop.area),
      upi: shop.upi,
      verified: false,
      products: [],
    })
  }
  s.people.push(p)
  return p
}
function active(s: State, user: string) {
  const p = s.people.find((x) => x.id === user)
  check(p && !p.blocked, 'This account is unavailable. Contact the administrator.')
  return p
}
function leadUnavailable(s: State, o: Order) {
  return !s.people.some((p) => p.id === o.lead && !p.blocked)
}
function availableShop(s: State, id: string) {
  return s.shops.find(
    (x) => x.id === id && x.verified && s.people.some((u) => u.id === x.id && !u.blocked),
  )
}
export function project(s: State, user: string, join = ''): View {
  const p = active(s, user),
    admin = p.role === 'admin'
  const shops = s.shops
    .filter(
      (x) => admin || x.id === user || (x.verified && !s.people.find((u) => u.id === x.id)?.blocked),
    )
    .map((x) => ({
      ...x,
      details: s.profiles?.[x.id]
        ? {
            address: s.profiles[x.id].address,
            hours: s.profiles[x.id].hours,
            contact: s.profiles[x.id].contact,
            photo: s.profiles[x.id].photo,
          }
        : undefined,
      upi:
        admin ||
        x.id === user ||
        s.orders.some(
          (o) =>
            o.shop === x.id &&
            o.stage === 'pay' &&
            o.when > Date.now() &&
            !leadUnavailable(s, o) &&
            o.members.some((m) => m.id === user),
        )
          ? x.upi
          : '',
    }))
  const orders = s.orders
    .filter((o) => (o.shop === user && p.verified) || o.members.some((m) => m.id === user))
    .map((o) => ({
      ...o,
      leadUnavailable: leadUnavailable(s, o),
      code: o.lead === user && o.stage === 'ready' && availableShop(s, o.shop) ? o.code : '',
      members: o.members.map((m) => ({
        ...m,
        ref: user === m.id || user === o.shop ? m.ref : '',
        code: m.id === user && o.stage === 'collected' ? m.code : '',
      })),
    }))
  const invited = s.orders.find(
    (o) =>
      o.id === join &&
      o.stage === 'open' &&
      o.closes > Date.now() &&
      !o.members.some((m) => m.id === user) &&
      !leadUnavailable(s, o) &&
      (!o.shop || availableShop(s, o.shop)),
  )
  const invite =
    invited && p.role === 'parent'
      ? {
          id: invited.id,
          title: invited.title,
          group: invited.group,
          stage: invited.stage,
          closes: invited.closes,
          items: invited.items,
          leadName: invited.leadName,
          count: kitCount(invited),
          remaining: invited.capacity - kitCount(invited),
          cost: kitCount(invited) < invited.capacity ? rate(invited.tiers, kitCount(invited) + 1) : 0,
          when: invited.when,
          shopName: availableShop(s, invited.shop)?.name,
        }
      : undefined
  return structuredClone({
    me: p,
    profile: s.profiles?.[user],
    people: admin ? s.people : [],
    shops,
    orders,
    reports: admin ? s.reports : s.reports.filter((r) => r.by === user),
    audit: admin ? s.audit : [],
    invite,
  })
}
export function change(s: State, user: string, a: Action, now = Date.now()) {
  const p = active(s, user),
    mine = s.shops.find((x) => x.id === user),
    shop = (k: string) => availableShop(s, k)
  function audit(event: string) {
    s.audit.unshift(new Date(now).toISOString() + ' · ' + p.name + ' · ' + event)
    s.audit.length = Math.min(s.audit.length, 500)
  }
  if (a.type === 'profile') {
    check(p.role !== 'admin', 'Administrator profiles are managed separately.')
    const optional = (v: unknown, n = 80) => (v === undefined || v === '' ? '' : field(v, n))
    const phone = (v: unknown) => {
      const text = optional(v, 18).replace(/[ ()-]/g, '')
      check(
        !text || /^(?:\+91)?[6-9][0-9]{9}$/.test(text),
        'Use a 10-digit Indian mobile number, optionally with +91.',
      )
      return text
    }
    const name = field(a.name, 42)
    const photo = optional(a.photo, 16500)
    check(
      !photo || /^data:image\/(?:webp|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(photo),
      'Choose a smaller photo.',
    )
    const profile: Profile = {
      phone: phone(a.phone),
      locality: optional(a.locality),
      school: mine ? '' : optional(a.school),
      grade: mine ? '' : optional(a.grade, 45),
      photo,
      address: mine ? optional(a.address, 160) : '',
      hours: mine ? optional(a.hours, 90) : '',
      contact: mine ? phone(a.contact) : '',
    }
    if (mine) {
      const title = field(a.store),
        area = field(a.area),
        upi = field(a.upi, 151)
      check(/^[a-z0-9._-]{2,100}@[a-z0-9.-]{2,50}$/i.test(upi), 'Enter the shop’s merchant UPI address.')
      const changed = name !== p.name || title !== mine.name || area !== mine.area || upi !== mine.upi
      if (changed) {
        check(
          !s.orders.some(
            (o) =>
              o.shop === user &&
              o.stage !== 'done' &&
              (o.stage !== 'cancelled' ||
                o.members.some((m) => ['verified', 'submitted'].includes(m.paid))),
          ),
          'Finish open orders and resolve outstanding refunds before changing merchant details.',
        )
        mine.name = title
        mine.area = area
        mine.upi = upi
        mine.verified = false
        p.verified = false
        audit('shop verification requested ' + user)
      }
    } else if (name !== p.name) p.verified = false
    p.name = name
    ;(s.profiles ??= {})[user] = profile
    return
  }
  if (['approve', 'block', 'resolve', 'verify'].includes(a.type)) {
    check(p.role === 'admin', 'Only administrators can do this.')
    if (a.type === 'resolve') {
      const t = s.reports.find((x) => x.id === a.target)
      check(t, 'Report missing.')
      t.done = true
    } else {
      const person = s.people.find((x) => x.id === a.target)
      check(person && person.role !== 'admin', 'Choose an eligible account.')
      if (a.type === 'block') person.blocked = !!a.value
      else {
        person.verified = !!a.value
        const sh = s.shops.find((x) => x.id === person.id)
        if (sh) sh.verified = person.verified
      }
    }
    audit(a.type + ' ' + a.target + ' ' + String(!!a.value))
    return
  }
  if (a.type === 'product') {
    check(mine && mine.verified, 'A verified shop is required.')
    const product = { id: id(), name: field(a.name), stock: num(a.stock, 200), tiers: prices(a.tiers) }
    check(
      product.tiers.every((t) => t.min <= product.stock),
      'Each price tier must start within the maximum kits per group.',
    )
    const named = mine.products.findIndex((i) => i.name.toLowerCase() === product.name.toLowerCase())
    const old = a.target ? mine.products.findIndex((i) => i.id === a.target) : named
    if (a.target) {
      check(old >= 0, 'This listing changed. Reopen the latest listing to edit it.')
      check(named < 0 || named === old, 'That name is already used by a different listing.')
    } else {
      check(named < 0, 'This listing already exists. Choose Edit prices to change it.')
    }
    // A fresh ID invalidates stale editor tabs and unconfirmed selections.
    if (old >= 0) mine.products[old] = product
    else {
      check(mine.products.length < 50, 'Remove a listing before adding another.')
      mine.products.push(product)
    }
    return
  }
  if (a.type === 'remove') {
    check(
      mine?.verified && mine.products.some((x) => x.id === a.target),
      'This listing is no longer available.',
    )
    mine.products = mine.products.filter((x) => x.id !== a.target)
    return
  }
  if (a.type === 'create') {
    check(p.role === 'parent', 'Only parents can start a basket.')
    check(
      s.orders.filter((x) => x.lead === user && !['done', 'cancelled'].includes(x.stage)).length < 10,
      'Finish or cancel an existing order before starting another.',
    )
    check(
      Array.isArray(a.items) && a.items.length && a.items.length <= 30,
      'Choose 1–30 different materials.',
    )
    const items: Item[] = a.items.map((i: Item) => ({ name: field(i.name, 65), qty: num(i.qty, 100) }))
    check(
      a.closes > now &&
        a.when > a.closes &&
        a.when - now < 90 * 86400000 &&
        Number.isInteger(a.closes) &&
        Number.isInteger(a.when),
      'Choose a future closing time and a later handover within 90 days.',
    )
    const o: Order = {
      id: id(),
      title: field(a.title),
      group: field(a.group, 45),
      lead: user,
      leadName: p.name,
      items,
      pickup: field(a.pickup, 140),
      closes: a.closes,
      when: a.when,
      shop: '',
      members: [member(p, 1)],
      chat: [],
      tiers: [],
      price: 0,
      stage: 'open',
      capacity: 200,
      code: code(),
      tries: 0,
      lockedUntil: 0,
    }
    s.orders.unshift(o)
    audit('opened ' + o.id)
    return o.id
  }
  const o = s.orders.find((x) => x.id === a.order)
  check(o, 'Order unavailable.')
  const me = o.members.find((m) => m.id === user),
    lead = o.lead === user,
    seller = o.shop === user
  const total = kitCount(o),
    open = o.stage === 'open' && now < o.closes
  const paused = leadUnavailable(s, o) || (!!o.shop && !shop(o.shop))
  if (seller) check(mine?.verified, 'Shop verification is required to access this basket.')
  if (paused && ['join', 'select', 'lock', 'accept', 'pay', 'ready', 'pickup'].includes(a.type))
    throw Error('This order is on hold. Contact the administrator before proceeding.')
  if (a.type === 'join') {
    check(
      open && !me && p.role === 'parent' && total < o.capacity,
      'This basket is full, closed or already joined.',
    )
    o.members.push(member(p, 1))
    return
  }
  check(!!me || seller, 'Only members of this order can do that.')
  const target = o.members.find((m) => m.id === a.target)
  if (a.type === 'chat') {
    check(!['cancelled', 'done'].includes(o.stage), 'The conversation is archived.')
    check(o.chat.length < 500, 'Chat is full.')
    o.chat.push({
      author: p.name + ' · ' + (lead ? 'Lead' : seller ? 'Shop' : 'Parent'),
      time: now,
      text: field(a.text, 500),
    })
    return
  }
  if (a.type === 'report') {
    check(
      !s.reports.some((x) => x.by === user && x.order === o.id && !x.done),
      'Your report is already being reviewed.',
    )
    s.reports.unshift({
      id: id(),
      by: user,
      order: o.id,
      lead: o.lead,
      shop: o.shop,
      reason: field(a.reason, 360),
      done: false,
    })
    return
  }
  if (a.type === 'qty') {
    check(open && me, 'Quantities are locked.')
    check(total - me.qty + a.qty <= o.capacity, 'This exceeds the available stock.')
    if (a.qty === 0 && !lead) o.members = o.members.filter((m) => m.id !== user)
    else me.qty = num(a.qty, 10)
    return
  }
  if (a.type === 'select') {
    check(
      lead && o.stage === 'open' && now < o.when && !o.shop,
      'Only the lead can choose a shop once before handover.',
    )
    const sh = shop(a.shop),
      product = sh?.products.find((x) => x.id === a.product)
    check(sh && product && product.stock >= total, 'Choose a verified shop with enough kits.')
    o.shop = sh.id
    o.listing = product.name
    o.tiers = structuredClone(product.tiers)
    o.capacity = product.stock
    o.chat.push({
      author: 'GroupBasket',
      time: now,
      text:
        'Selected ' +
        product.name +
        ' from ' +
        sh.name +
        '. The shop will confirm the materials and availability.',
    })
  } else if (a.type === 'lock') {
    check(
      lead && o.stage === 'open' && shop(o.shop) && now < o.when,
      'Choose a verified shop before closing the order.',
    )
    check(
      total === a.total && rate(o.tiers, total) === a.price,
      'The group changed. Review the current total.',
    )
    o.price = rate(o.tiers, total)
    o.stage = 'review'
  } else if (a.type === 'accept') {
    check(
      seller && shop(user) && o.stage === 'review' && now < o.when,
      'The shop must confirm before handover.',
    )
    o.stage = 'pay'
  } else if (a.type === 'pay') {
    check(
      me &&
        shop(o.shop) &&
        o.stage === 'pay' &&
        me.paid === 'pending' &&
        a.approve === true &&
        a.amount === me.qty * o.price &&
        now < o.when,
      'Check the payment deadline and approve the locked amount and lead before submitting.',
    )
    const ref = field(a.ref, 28).toUpperCase()
    check(/^[A-Z0-9]{8,28}$/.test(ref), 'Enter the payment transaction reference, without spaces.')
    check(
      !s.orders.some((x) => x.shop === o.shop && x.members.some((m) => m.ref === ref)),
      'That payment reference was already submitted.',
    )
    me.paid = 'submitted'
    me.needsCorrection = false
    me.ref = ref
  } else if (a.type === 'receipt') {
    check(
      seller && shop(user) && o.stage === 'pay' && target?.paid === 'submitted' && a.ref === target.ref,
      'This payment is no longer pending.',
    )
    if (a.ok === true) target.paid = 'verified'
    else {
      target.ref = ''
      target.needsCorrection = true
      target.paid = 'pending'
    }
    if (o.members.every((m) => m.paid === 'verified')) o.stage = 'packing'
  } else if (a.type === 'ready') {
    check(seller && shop(user) && o.stage === 'packing', 'Confirm every payment first.')
    o.stage = 'ready'
  } else if (a.type === 'pickup' || a.type === 'deliver') {
    const pick = a.type === 'pickup'
    check(
      pick
        ? seller && shop(user) && o.stage === 'ready'
        : lead && o.stage === 'collected' && target && !target.received,
      'Check the handover stage.',
    )
    check(o.lockedUntil <= now, 'Too many attempts. Try again in five minutes.')
    if (field(a.code, 12).toUpperCase() !== (pick ? o.code : target!.code)) {
      if (++o.tries >= 5) {
        o.tries = 0
        o.lockedUntil = now + 300000
      }
      audit('incorrect handover code ' + o.id)
      return 'incorrect'
    }
    o.tries = 0
    o.lockedUntil = 0
    if (pick) {
      o.stage = 'collected'
      o.members.find((m) => m.id === o.lead)!.received = true
    } else target!.received = true
    if (o.members.every((m) => m.received)) o.stage = 'done'
  } else if (a.type === 'cancel') {
    check(
      (lead || seller) && ['open', 'review', 'pay', 'packing', 'ready'].includes(o.stage),
      'This order cannot be cancelled.',
    )
    o.stage = 'cancelled'
  } else if (a.type === 'refund') {
    check(
      seller && o.stage === 'cancelled' && target && ['submitted', 'verified'].includes(target.paid),
      'Only a shop can reconcile a cancelled payment.',
    )
    target.paid = 'refunded'
  } else throw new ValidationError('Unknown action.')
  audit(a.type + ' ' + o.id + (target ? ' ' + target.id : ''))
}
