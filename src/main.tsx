import { SignIn } from './SignIn'
import { ProfilePage } from './ProfilePage'
import { endSession, sessionMarker } from './auth'
import { parse, materialProblem, basketStatus, route } from './workflow.ts'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef, type FormEvent } from 'react'
import {
  ShoppingBasket,
  ArrowLeft,
  AlertCircle,
  LoaderCircle,
  UsersRound,
  Store,
  ShieldCheck,
  Plus,
  Minus,
  Trash2,
  X,
  Clock,
  MessageCircle,
  PackageCheck,
  Copy,
  Check,
  MapPin,
  ClipboardList,
  Sparkles,
  Send,
  LogOut,
  Flag,
  Search,
  ReceiptIndianRupee,
  KeyRound,
  Printer,
  CircleCheck,
  RotateCcw,
  Share2,
  Pencil,
  UserRound,
  LockKeyhole,
} from 'lucide-react'
import {
  kitCount,
  rate,
  type Action,
  type Order,
  type View,
  type Item,
  type Price,
} from '../supabase/functions/basket/engine.ts'
import {
  demoState,
  resetDemo,
  send,
  example,
  priceList,
  dateInput,
  time,
  money,
  preview,
} from './client'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/dm-sans/latin-800.css'
import './style.css'

type Run = (a: Action, done?: (id?: string) => void) => void
type Props = { v: View; run: Run }
const nameOf = { parent: 'Parent', shop: 'Shopkeeper', admin: 'Admin' }
const initialInvite = () => route(location.hash).invite
const shareLink = (o: Order) => location.origin + location.pathname + '#join=' + o.id
const form = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}
function Logo() {
  return (
    <span className="logo">
      <img src="./flower.svg" alt="" />
      GroupBasket
    </span>
  )
}
function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [state, set] = useState('')
  return (
    <>
      <button
        className="soft"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            set('copied')
            setTimeout(() => set(''), 2000)
          } catch {
            set('select')
          }
        }}
      >
        {state === 'copied' ? <Check /> : <Copy />}
        {state === 'copied' ? 'Copied' : label}
      </button>
      {state === 'select' && <input readOnly value={value} onFocus={(e) => e.target.select()} />}
    </>
  )
}
function Field({
  label,
  name,
  value = '',
  placeholder = '',
  type = 'text',
  max = 80,
}: {
  label: string
  name: string
  value?: string
  placeholder?: string
  type?: string
  max?: number
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        required
        name={name}
        maxLength={max}
        defaultValue={value}
        placeholder={placeholder}
        autoComplete="off"
      />
    </label>
  )
}
function Count({ n, set, limit = 10 }: { n: number; set: (x: number) => void; limit?: number }) {
  return (
    <span className="count">
      <button type="button" aria-label="Remove one" disabled={n <= 1} onClick={() => set(n - 1)}>
        <Minus />
      </button>
      <b>{n}</b>
      <button type="button" aria-label="Add one" disabled={n >= limit} onClick={() => set(n + 1)}>
        <Plus />
      </button>
    </span>
  )
}
function Heading({ tag, title, desc }: { tag: string; title: string; desc?: string }) {
  return (
    <section className="heading">
      <div className="wrap">
        <div className="eyebrow">{tag}</div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
    </section>
  )
}
function Welcome({
  pending,
  invite,
  auth,
  explore,
}: {
  pending: boolean
  invite: string
  auth: (v: View, key?: string, fresh?: boolean) => void
  explore: () => void
}) {
  const [mode, modeSet] = useState(invite && !preview ? 'signup' : '')
  const [signing, lock] = useState(false)
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const error = modal.current?.querySelector('#auth-error')
    if (error) error.textContent = ''
    if (mode) modal.current?.showModal()
    else modal.current?.close()
  }, [mode])
  function close() {
    if (signing) return
    modeSet('')
    void endSession().catch(() => {})
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <Logo />
          <div className="row">
            <a className="navlink" href="#how">
              How it works
            </a>
            {!preview && <button onClick={() => modeSet('login')}>Sign in</button>}
          </div>
        </div>
      </header>
      <section className="hero">
        <div className="heroimage" />
        <div className="wrap">
          <div className="intro">
            <div className="eyebrow">
              <span className="dot" /> {invite ? 'Class invitation' : 'Community group orders'}
            </div>
            <h1>
              {invite ? 'Join your class' : 'School supplies,'}
              <br />
              <span>{invite ? 'basket.' : 'better together.'}</span>
            </h1>
            <p>
              Turn one school message into a shared kit. Get a group price from a local shop and pick
              everything up together.
            </p>
            <div className="row">
              {!preview && (
                <button onClick={() => modeSet('signup')}>
                  <ShoppingBasket />
                  {invite ? 'Join a basket' : 'Create account'}
                </button>
              )}
              <button className={preview ? '' : 'outline'} onClick={explore}>
                Explore demo
              </button>
            </div>
            {preview ? (
              <small>Interactive preview · Sample data only</small>
            ) : (
              <small>
                Already have an account or key?{' '}
                <button className="link" onClick={() => modeSet('login')}>
                  Sign in
                </button>
              </small>
            )}
          </div>
        </div>
      </section>
      <section className="wrap steps" id="how">
        <h2>From the class chat to pickup</h2>
        <div className="trio">
          <div>
            <i>
              <ClipboardList />
            </i>
            <h3>Build a kit</h3>
            <p>Paste the teacher’s list, check quantities and choose a shop.</p>
          </div>
          <div>
            <i>
              <UsersRound />
            </i>
            <h3>Bring parents together</h3>
            <p>Share a private link. Each family can add a kit and see the new price.</p>
          </div>
          <div>
            <i>
              <PackageCheck />
            </i>
            <h3>Collect in one trip</h3>
            <p>Each parent pays the shop. One parent collects and hands out the kits.</p>
          </div>
        </div>
      </section>
      <dialog
        ref={modal}
        aria-labelledby="auth-title"
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
      >
        <div className="between">
          <Logo />
          <button disabled={pending || signing} className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {mode && <SignIn initial={mode} invite={invite} complete={auth} lock={lock} />}
      </dialog>
    </>
  )
}
function Builder({ run, grade }: { run: Run; grade?: string }) {
  const [message, setMsg] = useState(''),
    [items, itemsSet] = useState<Item[]>([]),
    [title, setTitle] = useState('')
  const [started] = useState(Date.now)
  const problem = materialProblem(items)
  const review = useRef<HTMLFormElement>(null)
  function read(s: string) {
    if (items.length && !confirm('Replace the current kit name and materials with the new list?')) return
    setMsg(s)
    if (window.matchMedia('(max-width:840px)').matches)
      review.current?.scrollIntoView({ block: 'start' })
    itemsSet(parse(s))
    setTitle(/sunflower/i.test(s) ? 'Sunflower kit' : 'Activity kit')
  }
  const next = started + 86400000
  return (
    <>
      <section className="minihero">
        <div className="heroimage" />
        <div className="wrap">
          <h1>
            What do you need
            <br />
            <span>for tomorrow?</span>
          </h1>
          <p>Turn a school message into a shared activity kit.</p>
        </div>
      </section>
      <div className="wrap grid">
        <section className="panel stack">
          <div className="between">
            <h2>
              <MessageCircle /> School message
            </h2>
            <button
              className="link"
              onClick={() => {
                read(example)
              }}
            >
              Try example
            </button>
          </div>
          <textarea
            value={message}
            onChange={(e) => setMsg(e.target.value)}
            aria-label="School message"
            maxLength={1800}
            rows={6}
            placeholder="Paste the materials list here, e.g. 5 craft sticks, 1 green sheet and 2 googly eyes."
          />
          <p className="hint">
            Separate items with commas or new lines. The original message stays on your device.
          </p>
          <button disabled={!message.trim()} onClick={() => read(message)} className="soft">
            <Sparkles />
            Read materials list
          </button>
          <div className="rule" />
          <p>Only include supplies. Leave out children’s names, phone numbers and private addresses.</p>
        </section>
        <form
          ref={review}
          className="panel stack"
          onSubmit={(e) => {
            const f = form(e)
            if (problem || !items.length) return
            run({
              type: 'create',
              title,
              group: f.group,
              pickup: f.pickup,
              items,
              closes: Date.parse(f.close + ':00+05:30'),
              when: Date.parse(f.when + ':00+05:30'),
            })
          }}
        >
          <h2>
            <ShoppingBasket /> Review kit
          </h2>
          <label>
            Kit name
            <input
              required
              maxLength={80}
              placeholder="Sunflower kit"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {items.map((item, i) => (
            <div className="item material" key={i}>
              <input
                required
                aria-label={'Material ' + (i + 1)}
                maxLength={65}
                placeholder="Material"
                aria-invalid={item.name.trim().length > 65}
                value={item.name}
                onChange={(e) =>
                  itemsSet(items.map((q, j) => (j === i ? { ...q, name: e.target.value } : q)))
                }
              />
              <label className="quantity">
                Qty
                <input
                  type="number"
                  aria-label={'Quantity ' + (i + 1)}
                  min={1}
                  max={100}
                  required
                  inputMode="numeric"
                  value={item.qty || ''}
                  aria-invalid={item.qty < 1 || item.qty > 100}
                  onChange={(e) =>
                    itemsSet(items.map((q, j) => (j === i ? { ...q, qty: +e.target.value } : q)))
                  }
                />
              </label>
              <button
                className="icon"
                type="button"
                aria-label="Remove material"
                onClick={() => itemsSet(items.filter((_, j) => i !== j))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            className="link left"
            type="button"
            disabled={items.length >= 30}
            onClick={() => itemsSet([...items, { name: '', qty: 1 }])}
          >
            <Plus />
            Add material
          </button>
          {problem && <p role="alert">{problem}</p>}
          <Field name="group" max={45} label="Class or group" placeholder="Class 2B" value={grade} />
          <Field
            name="pickup"
            max={140}
            label="Common handover point"
            placeholder="Apartment clubhouse"
          />
          <div className="pair">
            <Field
              name="close"
              label="Join by (IST)"
              type="datetime-local"
              value={dateInput(started + 3600000 * 2)}
            />
            <Field name="when" label="Handover (IST)" type="datetime-local" value={dateInput(next)} />
          </div>
          {!items.length && <small>Read the message or add a material to start.</small>}
          <button disabled={!items.length || !!problem}>Start group order</button>
          <small>You’ll be the lead and reserve the first kit.</small>
        </form>
      </div>
    </>
  )
}
function Catalogue({ v, run }: Props) {
  const sh = v.shops.find((x) => x.id === v.me.id)!
  const [tiers, set] = useState<Price[]>(priceList),
    [editor, edit] = useState({ name: '', stock: 40, target: '' })
  const formRef = useRef<HTMLFormElement>(null)
  function cancelEdit() {
    edit({ name: '', stock: 40, target: '' })
    set(priceList)
  }
  const badTier = tiers.some(
    (t, i) =>
      t.min > editor.stock ||
      t.price > 10000 ||
      t.price < 1 ||
      (i > 0 && (t.min <= tiers[i - 1].min || t.price >= tiers[i - 1].price)),
  )
  const last = tiers[tiers.length - 1]
  if (!sh.verified)
    return (
      <section className="wrap">
        <div className="panel">
          <h2>Awaiting shop verification</h2>
          <p>
            {sh.name} · {sh.area}
          </p>
          <p>An administrator must verify your shop and UPI ID before you can take orders.</p>
        </div>
      </section>
    )
  return (
    <div className="wrap grid">
      <form
        ref={formRef}
        className="stack panel"
        onSubmit={(e) => {
          e.preventDefault()
          if (!badTier) run({ type: 'product', ...editor, tiers }, cancelEdit)
        }}
      >
        <h2>
          <Store /> {editor.target ? 'Edit listing' : 'Set kit prices'}
        </h2>
        <label>
          Product or kit name
          <input
            required
            value={editor.name}
            maxLength={80}
            onChange={(e) => edit({ ...editor, name: e.target.value })}
            placeholder="Sunflower kit"
          />
        </label>
        <label>
          Maximum kits per group
          <input
            required
            type="number"
            min="1"
            max="200"
            value={editor.stock || ''}
            onChange={(e) => edit({ ...editor, stock: +e.target.value })}
          />
        </label>
        <div className="tier">
          <strong>From (kits)</strong>
          <strong>Price per kit (₹)</strong>
        </div>
        {tiers.map((t, i) => (
          <div className="tier" key={i}>
            {(['min', 'price'] as const).map((f) => (
              <input
                key={f}
                aria-label={(f === 'min' ? 'Minimum kits ' : 'Price per kit ') + (i + 1)}
                max={f === 'min' ? editor.stock : 10000}
                type="number"
                min="1"
                required
                disabled={!i && f === 'min'}
                value={t[f] || ''}
                onChange={(e) =>
                  set(tiers.map((p, j) => (j === i ? { ...p, [f]: +e.target.value } : p)))
                }
              />
            ))}
            <button
              className="icon"
              type="button"
              disabled={!i}
              onClick={() => set(tiers.filter((_, j) => j !== i))}
              aria-label="Remove price"
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          className="link left"
          type="button"
          disabled={tiers.length >= 6 || last.min >= editor.stock || last.price <= 1}
          onClick={() =>
            set([
              ...tiers,
              { min: Math.min(last.min + 5, editor.stock), price: Math.max(1, last.price - 5) },
            ])
          }
        >
          <Plus />
          Add price tier
        </button>
        {badTier && (
          <p role="alert">
            Each tier needs a higher quantity and a lower price. Stay within the maximum kits per group
            and ₹1–₹10,000 per kit.
          </p>
        )}
        <button disabled={badTier}>{editor.target ? 'Save changes' : 'Save prices'}</button>
        {editor.target && (
          <button type="button" className="link" onClick={cancelEdit}>
            Cancel edit
          </button>
        )}
        <small>Use the pencil to change a listing. Existing baskets keep their selected prices.</small>
      </form>
      <div className="panel stack">
        <h2>{sh.name}</h2>
        <p>{sh.area}</p>
        {!sh.products.length && <p>No listings yet. Set your first price.</p>}
        {sh.products.map((x) => (
          <article key={x.id}>
            <div className="between">
              <h3>{x.name}</h3>
              <div>
                <button
                  className="icon"
                  onClick={() => {
                    edit({ name: x.name, stock: x.stock, target: x.id })
                    formRef.current?.scrollIntoView({ block: 'start' })
                    set(x.tiers)
                  }}
                  aria-label="Edit prices"
                >
                  <Pencil />
                </button>
                <button
                  aria-label="Remove listing"
                  className="icon"
                  onClick={() => {
                    if (confirm('Remove ' + x.name + ' from the catalogue?'))
                      run({ type: 'remove', target: x.id }, () => {
                        if (editor.target === x.id) cancelEdit()
                      })
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            <Tiers list={x.tiers} />
            <small>Up to {x.stock} per order</small>
          </article>
        ))}
      </div>
    </div>
  )
}
function Tiers({ list, n = 0 }: { list: Price[]; n?: number }) {
  return (
    <div className="tiers">
      {list.map((t) => (
        <span key={t.min} className={rate(list, n) === t.price ? 'on' : ''}>
          {t.min}+ · {money(t.price)}
        </span>
      ))}
    </div>
  )
}
function Admin({ v, run }: Props) {
  const [term, find] = useState('')
  return (
    <div className="wrap grid">
      <section className="panel stack">
        <h2>
          <ShieldCheck /> Account review
        </h2>
        {v.people.length <= 1 && <p>New parents and shops will appear here for verification.</p>}
        <label className="item">
          <Search />
          <input
            value={term}
            aria-label="Find by name or account ID"
            placeholder="Find by name or account ID"
            onChange={(e) => find(e.target.value)}
          />
        </label>
        {term && (
          <button className="link left" onClick={() => find('')}>
            <X /> Show all accounts
          </button>
        )}
        {term &&
          !v.people.some(
            (p) =>
              p.role !== 'admin' &&
              [p.name, p.id, v.shops.find((sh) => sh.id === p.id)?.name]
                .join(' ')
                .toLowerCase()
                .includes(term.trim().toLowerCase()),
          ) && <p>No accounts match your search.</p>}
        {v.people
          .filter((p) => p.role !== 'admin')
          .map((p) => {
            const sh = v.shops.find((x) => x.id === p.id)
            if (
              !(p.name + ' ' + p.id + ' ' + (sh?.name || ''))
                .toLowerCase()
                .includes(term.trim().toLowerCase())
            )
              return null
            return (
              <article key={p.id}>
                <h3>
                  {sh?.name || p.name} ·{' '}
                  {p.blocked ? 'Suspended' : p.verified ? 'Verified' : 'Unverified'}
                </h3>
                <p>
                  {sh ? [p.name, sh.area, sh.upi].join(' · ') : 'Parent'} · {p.id.slice(0, 8)}
                </p>
                <div className="row">
                  <button
                    className="soft"
                    onClick={() => {
                      if (
                        confirm(
                          p.verified
                            ? 'Remove verification?'
                            : 'Have you independently verified the account' +
                                (sh ? ' and merchant UPI ID' : '') +
                                '?',
                        )
                      )
                        run({ type: 'verify', target: p.id, value: !p.verified })
                    }}
                  >
                    {p.verified ? 'Revoke verification' : 'Verify'}
                  </button>
                  <button
                    className="link"
                    onClick={() => {
                      if (confirm('Change access for ' + p.name + '?'))
                        run({ type: 'block', target: p.id, value: !p.blocked })
                    }}
                  >
                    {p.blocked ? 'Restore' : 'Suspend'}
                  </button>
                </div>
              </article>
            )
          })}
      </section>
      <section className="panel stack">
        <h2>
          <Flag /> Reports
        </h2>
        {!v.reports.length && <p>No reports received.</p>}
        {v.reports.map((r) => (
          <article key={r.id}>
            <b>{r.reason}</b>
            <p>
              Basket {r.order.slice(0, 8)} · From {r.by.slice(0, 8)}
            </p>
            <div className="row">
              {[r.by, r.lead, r.shop].map((id, i) =>
                id ? (
                  <button
                    key={i}
                    className="link"
                    onClick={() => {
                      find(id)
                      window.scrollTo(0, 0)
                    }}
                  >
                    View {['reporter', 'lead', 'shop'][i]}
                  </button>
                ) : null,
              )}
            </div>
            {r.done ? (
              <small>Resolved</small>
            ) : (
              <button className="soft" onClick={() => run({ type: 'resolve', target: r.id })}>
                Mark resolved
              </button>
            )}
          </article>
        ))}
        <h2>Recent activity</h2>
        {v.audit.slice(0, 25).map((a, i) => (
          <small key={i}>{a}</small>
        ))}
      </section>
    </div>
  )
}
function Orders({ v, go, run }: Props & { go: (s: string) => void }) {
  const [query, set] = useState(''),
    inv = v.invite && v.invite.closes > Date.now() ? v.invite : undefined
  const visible = v.orders.filter((o) =>
    (o.group + ' ' + o.title + ' ' + o.id).toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <section className="wrap stack">
      {inv && !v.orders.some((o) => o.id === inv.id) && (
        <div className="panel stack">
          <div className="eyebrow">Private invitation · {inv.group}</div>
          <h2>{inv.title}</h2>
          <p>
            {inv.leadName} is organising {inv.count} {inv.count === 1 ? 'kit' : 'kits'}.{' '}
            {!inv.remaining
              ? 'All kits are reserved. Check back if a place opens.'
              : inv.cost
                ? money(inv.cost) + ' per kit if you join.'
                : 'Shop price pending.'}
          </p>
          <div className="meta">
            <span>
              <Store />
              {inv.shopName || 'Shop pending'}
            </span>
            <span>
              <Clock /> Join by {time(inv.closes)} IST
            </span>
            <span>
              <PackageCheck /> Handover {time(inv.when)} IST
            </span>
          </div>
          <p>{inv.items.map((x) => x.qty + ' × ' + x.name).join(', ')}</p>
          <button disabled={!inv.remaining} onClick={() => run({ type: 'join', order: inv.id })}>
            {inv.remaining ? 'Join +1 and enter chat' : 'Basket full'}
          </button>
          <small>
            The group and selected shop can see your display name, quantity and chat messages. You
            approve the final price before paying.
          </small>
        </div>
      )}
      {initialInvite() && !inv && !v.orders.some((x) => x.id === initialInvite()) && (
        <p>
          Invitation unavailable. Check that the order is still open and you’re using a parent account.
        </p>
      )}
      <div className="between">
        <h2>Your baskets</h2>
        {v.me.role === 'parent' && (
          <button onClick={() => go('new')}>
            <Plus /> New basket
          </button>
        )}
      </div>
      {v.orders.length > 0 && (
        <label className="item">
          <Search />
          <input
            aria-label="Find by kit, class or code"
            placeholder="Find by kit, class or code"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      )}
      {!visible.length && (!inv || !!query) && (
        <div className="panel empty">
          <ShoppingBasket />
          <h3>{query ? 'No baskets match' : 'No orders yet'}</h3>
          <p>
            {v.me.role === 'parent'
              ? 'Start a basket or open a class invitation link.'
              : 'When parents select your listing, their baskets will appear here.'}
          </p>
        </div>
      )}
      {visible.map((o) => {
        const status = basketStatus(o, !!v.shops.find((s) => s.id === o.shop)?.verified)
        const mine = o.members.find((m) => m.id === v.me.id)
        const action = status.paused
          ? 'Contact admin'
          : status.expired
            ? 'Review with group'
            : o.stage === 'open' && o.lead === v.me.id && !o.shop
              ? 'Choose a shop'
              : o.stage === 'review' && v.me.id === o.shop
                ? 'Review and confirm'
                : o.stage === 'pay' && mine?.paid === 'pending'
                  ? mine.needsCorrection
                    ? 'Check reference'
                    : 'Payment due'
                  : o.stage === 'pay' &&
                      v.me.id === o.shop &&
                      o.members.some((m) => m.paid === 'submitted')
                    ? 'Check receipts'
                    : o.stage === 'ready' && o.lead === v.me.id
                      ? 'Show pickup code'
                      : o.stage === 'collected' && mine && !mine.received
                        ? 'Show handover code'
                        : ''
        return (
          <button className="panel orderline" key={o.id} onClick={() => go(o.id)}>
            <Thumb o={o} />
            <span className="grow">
              <small>
                {o.group} · {o.id.slice(0, 8)}
              </small>
              <strong>{o.title}</strong>
              <small>
                {kitCount(o)} {kitCount(o) === 1 ? 'kit' : 'kits'} · {time(o.when)} IST
              </small>
            </span>
            <span className="statuscol">
              <span className={'badge' + (status.paused || status.expired ? ' attention' : '')}>
                {status.badge}
              </span>
              {action && <small className="todo">{action}</small>}
            </span>
            <strong>
              {o.tiers.length ? money(o.price || rate(o.tiers, status.n)) + ' / kit' : 'No quote'}
            </strong>
          </button>
        )
      })}
    </section>
  )
}
function Thumb({ o }: { o: Order }) {
  return /sunflower/i.test(o.title) ? (
    <img className="thumb" src="./sunflower.jpg" alt="" />
  ) : (
    <i className="thumb">
      <ShoppingBasket />
    </i>
  )
}
function Basket({
  v,
  o,
  run,
  demo,
  back,
}: {
  v: View
  o: Order
  run: Run
  demo: boolean
  back: () => void
}) {
  const [report, show] = useState(false),
    [chat, say] = useState(''),
    [materials, expand] = useState(false)
  const stage = o.stage,
    lead = o.lead === v.me.id,
    seller = o.shop === v.me.id,
    me = o.members.find((m) => m.id === v.me.id)
  const sh = v.shops.find((x) => x.id === o.shop),
    { n, open, full, paused, expired, available, canJoin, badge } = basketStatus(o, !!sh?.verified),
    amount = o.price || rate(o.tiers, n)
  const messages = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)
  useEffect(() => {
    const el = messages.current
    if (el && atEnd.current) el.scrollTop = el.scrollHeight
  }, [o.chat.length])
  const paid = o.members.filter((m) => m.paid === 'verified').length,
    received = o.members.filter((m) => m.received).length
  const act = (a: Action, cb?: (id?: string) => void) => run({ ...a, order: o.id }, cb)
  const next = o.tiers.find((t) => t.min > n && t.min <= o.capacity)
  const handoff = (target?: string) => (
    <form
      className="item"
      onSubmit={(e) => act({ type: target ? 'deliver' : 'pickup', target, code: form(e).code })}
    >
      <input required aria-label="Handover code" placeholder="Handover code" name="code" maxLength={8} />
      <button>Confirm</button>
    </form>
  )
  return (
    <div className="wrap stack">
      <button className="link left" onClick={back}>
        <ArrowLeft />
        My orders
      </button>
      <section className="panel">
        <div className="between">
          <div className="row">
            <Thumb o={o} />
            <div>
              <div className="eyebrow">
                {o.group} · {o.id.slice(0, 8)}
              </div>
              <h2>{o.title}</h2>
              <p>Lead · {o.leadName}</p>
            </div>
          </div>
          <span className={'badge' + (paused || expired ? ' attention' : '')}>{badge}</span>
        </div>
        <div className="stats">
          <div>
            <small>Kits</small>
            <b>{n}</b>
          </div>
          <div>
            <small>Per kit</small>
            <b>{amount ? money(amount) : 'TBC'}</b>
          </div>
          <div>
            <small>Order total</small>
            <b>{amount ? money(amount * n) : 'TBC'}</b>
          </div>
        </div>
        <Tiers list={o.tiers} n={n} />
        {canJoin && next && (
          <small>
            {next.min - n} more kits unlock {money(next.price)} each.
          </small>
        )}
        <div className="meta">
          <span>
            <Clock /> Join by {time(o.closes)} IST
          </span>
          <span>
            <MapPin /> {o.pickup} · {time(o.when)} IST
          </span>
        </div>
        {paused ? (
          <p className="note">
            <AlertCircle /> The lead or shop is unavailable. Pause payments and pickup, and report this
            to the administrator.
          </p>
        ) : expired ? (
          <p className="note">
            The handover time has passed. New payments are closed. Use chat to check any outstanding
            transfers with the shop before cancelling.
          </p>
        ) : stage === 'open' && !open ? (
          <p className="note">
            Joining is closed. Quantities are fixed.{' '}
            {lead
              ? o.shop
                ? 'Review the total and request shop approval.'
                : 'Choose a shop before handover.'
              : 'The lead can now confirm the order.'}
          </p>
        ) : open && full ? (
          <p className="note">All {o.capacity} kits are reserved. No more kits can be added.</p>
        ) : null}
        {canJoin && !seller && (
          <div className="row">
            {demo ? (
              <small>Demo orders stay on this device. Sharing is disabled.</small>
            ) : (
              <>
                <CopyButton label="Copy invite" value={shareLink(o)} />
                <a
                  className="button soft"
                  rel="noopener noreferrer"
                  target="_blank"
                  href={
                    'https://wa.me/?text=' +
                    encodeURIComponent(
                      'Join our ' + o.title + ' group order on GroupBasket. ' + shareLink(o),
                    )
                  }
                >
                  <Share2 />
                  WhatsApp
                </a>
              </>
            )}
          </div>
        )}
      </section>
      <div className="grid inner">
        <div className="stack">
          <section className="stack panel">
            <div className="between">
              <h2>
                <ClipboardList /> {materials ? 'Packing list' : 'Inside each kit'}
              </h2>
              <button className="link" onClick={() => expand(!materials)}>
                {materials ? 'Per kit' : 'All ' + n + ' kits'}
              </button>
            </div>
            {o.items.map((x, i) => (
              <div key={i} className="between line">
                <span>{x.name}</span>
                <b>{x.qty * (materials ? n : 1)}</b>
              </div>
            ))}
            {seller && (
              <button
                className="soft"
                onClick={() => {
                  expand(true)
                  setTimeout(() => window.print(), 100)
                }}
              >
                <Printer />
                Print packing list
              </button>
            )}
            {me && open && (
              <div className="between">
                <b>Your kits</b>
                <Count
                  n={me.qty}
                  limit={Math.min(10, me.qty + o.capacity - n)}
                  set={(qty) => act({ type: 'qty', qty })}
                />
                {!lead && (
                  <button
                    className="link danger"
                    onClick={() => {
                      if (
                        confirm(
                          'Leave this basket and its chat? You will need an open invitation to rejoin.',
                        )
                      )
                        act({ type: 'qty', qty: 0 })
                    }}
                  >
                    Leave
                  </button>
                )}
              </div>
            )}
            {me && (
              <small>
                Your share · {me.qty} {me.qty === 1 ? 'kit' : 'kits'} ·{' '}
                {amount ? money(me.qty * amount) : 'Waiting for price'}
              </small>
            )}
          </section>
          <section className="panel stack">
            <h2>
              <Store /> {sh?.name || (o.shop ? 'Shop unavailable' : 'Shop selection')}
            </h2>
            {sh && (
              <div className="merchant-details">
                {sh.details?.photo && <img alt="" className="avatar-mini" src={sh.details.photo} />}
                <p>
                  {[sh.area, sh.details?.address, sh.details?.hours, sh.details?.contact]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            )}
            {o.listing && <small>Selected kit · {o.listing}</small>}
            {lead && stage === 'open' && available && !o.shop && (
              <>
                <p>
                  Choose a listing that covers the materials. The selected shop can see the order and
                  chat history. Your choice is final for this basket.
                </p>
                {v.shops.flatMap((s) => s.products).length === 0 && (
                  <div className="note">
                    No verified listings yet. Ask a local shop to register and add the kit. Refresh to
                    check for new prices before handover.
                  </div>
                )}
                {v.shops.flatMap((s) =>
                  s.products.map((x) => (
                    <article key={x.id}>
                      <div className="between">
                        <h3>{x.name}</h3>
                        <b>{money(rate(x.tiers, n))} each</b>
                      </div>
                      <p>
                        {s.name} · {s.area} · Up to {x.stock}
                      </p>
                      <Tiers list={x.tiers} />
                      <button
                        className="soft"
                        disabled={x.stock < n}
                        onClick={() => {
                          if (
                            confirm(
                              'Choose ' +
                                s.name +
                                ' for this order and share the group chat with them? This choice is final.',
                            )
                          )
                            act({ type: 'select', shop: s.id, product: x.id })
                        }}
                      >
                        {x.stock < n ? 'Insufficient stock' : 'Select listing'}
                      </button>
                    </article>
                  )),
                )}
              </>
            )}
            {stage === 'open' &&
              available &&
              (lead ? (
                <button
                  disabled={!sh}
                  onClick={() => {
                    if (
                      confirm(
                        'Close joining and request shop approval for ' +
                          n +
                          ' kits at ' +
                          money(amount) +
                          ' each?',
                      )
                    )
                      act({ type: 'lock', total: n, price: amount })
                  }}
                >
                  Lock price and request approval
                </button>
              ) : (
                <p>Waiting for the lead to request shop approval.</p>
              ))}
            {stage === 'review' &&
              available &&
              (seller ? (
                <>
                  <p>
                    Confirm you have all materials and can pack {n} kits at the displayed price by the
                    agreed time.
                  </p>
                  <button onClick={() => act({ type: 'accept' })}>Confirm stock and price</button>
                </>
              ) : (
                <p>Waiting for shop approval. Please don’t pay yet.</p>
              ))}
            {stage === 'pay' && available && me && me.paid === 'pending' && sh?.upi && (
              <form
                className="stack"
                onSubmit={(e) => {
                  const f = form(e)
                  act({ type: 'pay', amount: me.qty * amount, ref: f.ref, approve: f.consent === 'on' })
                }}
              >
                <h3>
                  {me.needsCorrection ? 'Check reference for' : 'Pay'} {money(me.qty * amount)}{' '}
                  {me.needsCorrection ? 'at' : 'to'} {sh.name}
                </h3>
                {me.needsCorrection ? (
                  <p className="note">
                    The shop could not match your reference. Check your transaction and contact the shop
                    in chat. If you already paid, do not pay again. Submit the corrected reference below.
                  </p>
                ) : demo ? (
                  <p className="note">Demo only. No money will be sent.</p>
                ) : (
                  <>
                    <p>
                      Pay the shop directly. Verify the recipient in your UPI app before paying. Never
                      share your UPI PIN.
                    </p>
                    <div className="between">
                      <b>{sh.upi}</b>
                      <CopyButton value={sh.upi} />
                    </div>
                    <a
                      className="button soft"
                      onClick={(e) => {
                        if (
                          Date.now() >= o.when ||
                          !confirm(
                            'Approve ' +
                              money(me.qty * amount) +
                              ' to ' +
                              sh.name +
                              ' and authorise ' +
                              o.leadName +
                              ' to collect your kits? Return here with your payment reference.',
                          )
                        )
                          e.preventDefault()
                      }}
                      href={
                        'upi://pay?pa=' +
                        encodeURIComponent(sh.upi) +
                        '&pn=' +
                        encodeURIComponent(sh.name) +
                        '&am=' +
                        me.qty * amount +
                        '&cu=INR&tn=' +
                        encodeURIComponent('Kit ' + o.id.slice(0, 8))
                      }
                    >
                      Open UPI app
                    </a>
                  </>
                )}
                <Field
                  label="UPI transaction reference"
                  name="ref"
                  max={28}
                  value={demo ? 'DEMO' + o.id.slice(0, 8) + me.id.slice(0, 8) : ''}
                />
                <label className="consent">
                  <input required name="consent" type="checkbox" />I approve {money(me.qty * amount)} and
                  authorise {o.leadName} to collect my {me.qty === 1 ? 'kit' : 'kits'}.
                </label>
                <button>
                  <ReceiptIndianRupee />
                  Submit for shop verification
                </button>
              </form>
            )}
            {stage === 'pay' && available && me && !sh?.upi && (
              <p>Shop unavailable. Pause payment and contact the administrator.</p>
            )}
            {stage === 'pay' && me && me.paid !== 'pending' && (
              <p>
                {me.paid === 'verified'
                  ? 'Your payment is confirmed.'
                  : 'The shop is checking your reference.'}
              </p>
            )}
            {stage === 'packing' &&
              !paused &&
              (seller ? (
                <button onClick={() => act({ type: 'ready' })}>Mark all kits ready</button>
              ) : (
                <p>The shop is packing the kits.</p>
              ))}
            {stage === 'ready' &&
              !paused &&
              (seller ? (
                <>
                  <p>Enter the lead’s pickup code at the counter.</p>
                  {handoff()}
                </>
              ) : lead ? (
                <>
                  <p>Show the shop this code only when collecting all kits.</p>
                  <strong className="code">{o.code}</strong>
                </>
              ) : (
                <p>The lead can now pick up the kits.</p>
              ))}
            {stage === 'collected' && me && !lead && !me.received && (
              <>
                <p>Show this code to the lead when you receive your kits.</p>
                <strong className="code">{me.code}</strong>
              </>
            )}
            {stage === 'collected' && (
              <p>
                {received} of {o.members.length} handovers confirmed.
              </p>
            )}
            {stage === 'done' && (
              <p className="note">
                <CircleCheck /> Everyone received their kits.
              </p>
            )}
            {stage === 'cancelled' && (
              <p className="note">
                Cancelled. The shop must check any submitted payments and return funds directly. Refunds
                are manual.
              </p>
            )}
            {(lead || seller) && !['collected', 'done', 'cancelled'].includes(stage) && (
              <button
                className="link danger"
                onClick={() => {
                  if (
                    confirm(
                      'Cancel the entire group order? The shop will need to reconcile any payments.',
                    )
                  )
                    act({ type: 'cancel' })
                }}
              >
                Cancel order
              </button>
            )}
          </section>
        </div>
        <div className="stack">
          <section className="panel stack">
            <h2>
              <UsersRound /> {o.members.length} {o.members.length === 1 ? 'family' : 'families'}
            </h2>
            {stage === 'pay' && (
              <p>
                {paid} of {o.members.length} payments verified. All must be confirmed before packing.
              </p>
            )}
            {o.members.map((m) => (
              <article key={m.id}>
                <div className="between">
                  <b>
                    {m.name}
                    {m.id === o.lead ? ' · Lead' : ''}
                    {m.id === v.me.id ? ' (you)' : ''}
                  </b>
                  <span>
                    {m.qty} × {amount ? money(amount) : 'TBC'}
                  </span>
                </div>
                {stage !== 'open' && stage !== 'review' && (
                  <small>
                    {stage === 'cancelled'
                      ? m.paid === 'refunded'
                        ? 'Reconciled'
                        : m.paid === 'pending'
                          ? 'Cancelled'
                          : 'Check with shop'
                      : m.needsCorrection
                        ? 'Check reference'
                        : m.received
                          ? 'Received'
                          : m.paid === 'refunded'
                            ? 'Refund reconciled'
                            : m.paid === 'verified'
                              ? 'Payment verified'
                              : m.paid === 'submitted'
                                ? 'Checking payment'
                                : 'Awaiting payment'}
                  </small>
                )}
                {seller && m.ref && (
                  <p>
                    Ref {m.ref} · {money(m.qty * amount)}
                  </p>
                )}
                {seller && stage === 'pay' && m.paid === 'submitted' && (
                  <div className="row">
                    <button
                      className="soft"
                      onClick={() => {
                        if (
                          confirm(
                            'Have you matched this reference and amount to a credit in the merchant account?',
                          )
                        )
                          act({ type: 'receipt', target: m.id, ref: m.ref, ok: true })
                      }}
                    >
                      Verify receipt
                    </button>
                    <button
                      className="link"
                      onClick={() => {
                        if (confirm('Ask ' + m.name + ' to check this reference?'))
                          act({ type: 'receipt', target: m.id, ref: m.ref, ok: false })
                      }}
                    >
                      Reject reference
                    </button>
                  </div>
                )}
                {seller && stage === 'cancelled' && ['submitted', 'verified'].includes(m.paid) && (
                  <button
                    className="soft"
                    onClick={() => {
                      if (confirm('Has the bank confirmed a refund or no incoming payment?'))
                        act({ type: 'refund', target: m.id })
                    }}
                  >
                    Mark reconciled
                  </button>
                )}
                {lead && stage === 'collected' && !m.received && handoff(m.id)}
              </article>
            ))}
          </section>
          <section className="panel stack">
            <h2>
              <MessageCircle /> Order chat
            </h2>
            <small>Private to this group and selected shop. Never post payment or pickup codes.</small>
            <div
              className="messages"
              aria-live="polite"
              ref={messages}
              onScroll={(e) => {
                const el = e.currentTarget
                atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 45
              }}
            >
              {!o.chat.length && <p>No messages yet.</p>}
              {o.chat.map((m, i) => (
                <div key={i}>
                  <small>
                    {m.author} · {time(m.time)}
                  </small>
                  <div>{m.text}</div>
                </div>
              ))}
            </div>
            {!['done', 'cancelled'].includes(stage) && (
              <form
                className="item"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (chat.trim()) {
                    atEnd.current = true
                    act({ type: 'chat', text: chat.trim() }, () =>
                      say((current) => (current === chat ? '' : current)),
                    )
                  }
                }}
              >
                <input
                  required
                  aria-label="New message"
                  maxLength={500}
                  placeholder="Write a message"
                  value={chat}
                  onChange={(e) => say(e.target.value)}
                />
                <button disabled={!chat.trim()} aria-label="Send message">
                  <Send />
                </button>
              </form>
            )}
            <button className="link left" onClick={() => show(!report)}>
              <Flag />
              Report a problem
            </button>
            {report && (
              <form
                className="stack"
                onSubmit={(e) => act({ type: 'report', reason: form(e).reason }, () => show(false))}
              >
                <textarea
                  required
                  maxLength={360}
                  name="reason"
                  placeholder="Describe the issue and include the relevant shop or parent name"
                />
                <button>Send report</button>
              </form>
            )}
            {v.reports
              .filter((r) => r.order === o.id)
              .map((r) => (
                <small key={r.id}>{r.done ? 'Report resolved' : 'Report sent for review'}</small>
              ))}
          </section>
        </div>
      </div>
    </div>
  )
}
function App() {
  const [demo, setDemo] = useState(!!sessionStorage.getItem('gb:demo'))
  const [token, setToken] = useState(
    sessionStorage.getItem('gb:demo') || sessionStorage.getItem('gb:key') || '',
  )
  const [v, display] = useState<View>(),
    [fresh, setFresh] = useState(() => (sessionStorage.getItem('gb:unsaved') ? token : '')),
    [pending, setPending] = useState(false),
    [notice, notify] = useState(''),
    [page, to] = useState(() => route(location.hash).page),
    [error, warn] = useState('')
  const seq = useRef(0),
    busy = useRef(false)
  const lastPage = useRef(page)
  function go(x: string, replace = false) {
    const hash =
      x === 'profile'
        ? '#profile'
        : x === 'orders'
          ? ''
          : x === 'new'
            ? '#new'
            : '#basket=' + encodeURIComponent(x)
    if (location.hash !== hash) {
      const update = replace ? 'replaceState' : 'pushState'
      history[update](null, '', location.pathname + location.search + hash)
    }
    lastPage.current = x
    to(x)
    warn('')
    notify('')
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => notify(''), 3500)
    return () => clearTimeout(t)
  }, [notice])
  function logout(force = false) {
    if (
      !force &&
      fresh &&
      !confirm('Have you stored your key? Signing out will remove it from this tab.')
    )
      return
    seq.current++
    setPending(false)
    sessionStorage.removeItem('gb:unsaved')
    busy.current = false
    sessionStorage.removeItem('gb:demo')
    sessionStorage.removeItem('gb:key')
    if (token === sessionMarker) void endSession().catch(() => {})
    display(undefined)
    setFresh('')
    setToken('')
    setDemo(false)
    go('orders', true)
  }
  function demoAccount(id: string) {
    seq.current++
    busy.current = false
    setPending(false)
    sessionStorage.removeItem('gb:unsaved')
    sessionStorage.setItem('gb:demo', id)
    setToken(id)
    setDemo(true)
    display(undefined)
    go('orders', true)
  }
  const doAction = async (a: Action, done?: (id?: string) => void, quiet = false) => {
    if (busy.current) return
    if (!quiet) {
      busy.current = true
      setPending(true)
      notify('')
    }
    const turn = ++seq.current
    const originPage = lastPage.current
    if (!quiet) warn('')
    try {
      const data = await send({ ...a, invite: initialInvite() }, a.key || token, demo)
      if (seq.current !== turn) return
      const key = data.key || a.key
      if (key) {
        sessionStorage.setItem('gb:key', key)
        setToken(key)
        if (data.key) {
          sessionStorage.setItem('gb:unsaved', '1')
          setFresh(key)
        }
      }
      display(data.view)
      if (quiet) {
        warn((previous) => (previous.startsWith('Connection lost.') ? '' : previous))
        return
      }
      if (originPage !== lastPage.current) return
      if (data.result === 'incorrect')
        warn('The handover code did not match. Check the code with the recipient.')
      else if (a.type === 'create' || a.type === 'join') go(data.result || a.order, true)
      else if (a.type === 'qty' && !a.qty) go('orders', true)
      else {
        done?.(data.result)
        const feedback: Record<string, string> = {
          profile: 'Profile saved',
          product: 'Listing saved',
          remove: 'Listing removed',
          report: 'Report sent for review',
          pay: 'Reference sent to the shop',
          resolve: 'Report resolved',
          verify: 'Verification updated',
          block: 'Account access updated',
          receipt: a.ok ? 'Receipt confirmed' : 'Correction requested',
          select: 'Shop selected',
          lock: 'Sent to the shop for approval',
          refund: 'Reconciliation recorded',
          cancel: 'Basket cancelled',
          deliver: 'Handover confirmed',
        }
        notify(feedback[a.type] || '')
      }
    } catch (e) {
      if (seq.current !== turn) return
      const offline = e instanceof TypeError || (e instanceof Error && e.name === 'TimeoutError')
      const msg = offline
        ? 'Connection lost. Refresh and check your latest changes before retrying.'
        : e instanceof Error
          ? e.message
          : 'Could not connect. Please try again.'
      const alertSlot = document.querySelector('dialog[open] #auth-error')
      if (alertSlot) alertSlot.textContent = msg
      else warn(msg)
      if (
        token &&
        (msg.includes('account is unavailable') ||
          msg.includes('key not recognised') ||
          msg.includes('Session expired'))
      ) {
        logout(true)
        warn(msg)
      }
    } finally {
      if (turn === seq.current && !quiet) {
        busy.current = false
        setPending(false)
      }
    }
  }
  useEffect(() => {
    if (!token) return
    const poll = () => {
      if (!document.hidden) void doAction({ type: 'view' }, undefined, true)
    }
    poll()
    const t = setInterval(poll, 12000)
    const syncRoute = () => {
      const target = route(location.hash).page
      lastPage.current = target
      to(target)
      warn('')
      notify('')
      window.scrollTo(0, 0)
      poll()
    }
    window.addEventListener('hashchange', syncRoute)
    window.addEventListener('focus', poll)
    document.addEventListener('visibilitychange', poll)
    return () => {
      clearInterval(t)
      window.removeEventListener('hashchange', syncRoute)
      window.removeEventListener('focus', poll)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [token, demo])
  if (!v) {
    if (token)
      return (
        <main className="wrap panel stack">
          <Logo />
          <p>{error || 'Opening your baskets…'}</p>
          {error && <button onClick={() => void doAction({ type: 'view' })}>Try again</button>}
          <button onClick={() => logout()}>Back to sign in</button>
        </main>
      )
    return (
      <>
        <Welcome
          pending={pending}
          invite={initialInvite()}
          auth={(view, key, created) => {
            const marker = key || sessionMarker
            sessionStorage.setItem('gb:key', marker)
            if (created && key) {
              sessionStorage.setItem('gb:unsaved', '1')
              setFresh(key)
            }
            warn('')
            setToken(marker)
            display(view)
          }}
          explore={() => {
            const sample = demoState()
            const lead = sample.orders[0].lead
            demoAccount(sample.people.find((p) => p.id === lead && !p.blocked)?.id || 'admin')
          }}
        />
        {error && <p role="alert">{error}</p>}
      </>
    )
  }
  const role = v.me.role,
    order = v.orders.find((x) => x.id === page)
  return (
    <>
      {demo && (
        <div className="demo">
          <div className="wrap between">
            <b>Demo · Switch roles to try each step</b>
            <div className="row">
              <select
                aria-label="Demo account"
                value={token}
                onChange={(e) => demoAccount(e.target.value)}
              >
                {demoState().people.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.blocked}>
                    {p.name} · {nameOf[p.role]}
                    {p.blocked ? ' (suspended)' : ''}
                  </option>
                ))}
              </select>
              <button onClick={resetDemo} className="link">
                <RotateCcw />
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
      <header>
        <div className="wrap bar">
          <Logo />
          <nav>
            {!fresh && role !== 'admin' && (
              <>
                <button
                  className={page !== 'new' && page !== 'profile' ? 'current' : ''}
                  onClick={() => go('orders')}
                >
                  My orders
                </button>
                <button className={page === 'new' ? 'current' : ''} onClick={() => go('new')}>
                  {role === 'shop' ? 'Products' : 'Create kit'}
                </button>
                <button className={page === 'profile' ? 'current' : ''} onClick={() => go('profile')}>
                  Profile
                </button>
              </>
            )}
          </nav>
          <div className="row">
            <span className="profile">
              {v.profile?.photo ? (
                <img className="avatar-mini" src={v.profile.photo} alt="" />
              ) : (
                <UserRound />
              )}
              {v.me.name} · {nameOf[role]}
            </span>
            <button
              className="icon"
              aria-label={demo ? 'Exit demo' : 'Sign out'}
              onClick={() => logout()}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      {error && (
        <aside role="alert">
          {error}
          <button aria-label="Dismiss" className="icon" onClick={() => warn('')}>
            <X />
          </button>
        </aside>
      )}
      {pending ? (
        <div className="toast" role="status">
          <LoaderCircle className="spin" /> Saving…
        </div>
      ) : (
        notice && (
          <div className="toast" role="status">
            <Check />
            {notice}
          </div>
        )
      )}
      <main key={v.me.id} aria-busy={pending} inert={pending}>
        {fresh ? (
          <section className="wrap">
            <div className="panel save stack">
              <h2>
                <KeyRound /> Save your sign-in key
              </h2>
              <p>
                This key grants access to your {nameOf[role].toLowerCase()} account. Store it in your
                password manager now. Anyone with it can sign in. There’s no email recovery.
              </p>
              <code>{fresh}</code>
              <CopyButton value={fresh} label="Copy private key" />
              <button
                onClick={() => {
                  sessionStorage.removeItem('gb:unsaved')
                  setFresh('')
                }}
              >
                I’ve saved it
              </button>
            </div>
          </section>
        ) : role === 'admin' ? (
          <>
            <Heading
              title="Account safety"
              tag="Administration"
              desc="Review shops, parent accounts and reported orders."
            />
            <Admin v={v} run={doAction} />
          </>
        ) : page === 'profile' ? (
          <ProfilePage v={v} run={doAction} go={go} demo={demo} />
        ) : page === 'new' ? (
          role === 'parent' ? (
            <Builder run={doAction} grade={v.profile?.grade} />
          ) : (
            <>
              <Heading title="Your catalogue" tag="Shop workspace" />
              <Catalogue v={v} run={doAction} />
            </>
          )
        ) : order ? (
          <Basket key={order.id} v={v} o={order} run={doAction} demo={demo} back={() => go('orders')} />
        ) : (
          <>
            <Heading
              title={role === 'shop' ? 'Group orders' : 'Your group orders'}
              tag={role === 'shop' ? 'Shop workspace' : 'Parent workspace'}
              desc={
                role === 'parent'
                  ? 'Track the price, chat with the group and arrange collection.'
                  : 'Review each kit before accepting payment.'
              }
            />
            {role === 'shop' && !v.me.verified && (
              <div className="wrap note waiting">
                <ShieldCheck /> Awaiting verification. An administrator must verify your shop and
                merchant UPI ID before you can sell.
              </div>
            )}
            <Orders v={v} run={doAction} go={go} />
          </>
        )}
      </main>
      <footer className="wrap between">
        <span>
          <LockKeyhole /> {demo ? 'On-device demo' : 'GroupBasket pilot'} · All times IST
        </span>
        <button className="link" onClick={() => logout()}>
          {demo ? 'Exit demo' : 'Sign out'}
        </button>
      </footer>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
