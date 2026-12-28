import type { Provider } from './identity.ts'
import {
  ValidationError,
  blank,
  change,
  check,
  project,
  register,
  type State,
  type Action,
} from './engine.ts'

export type Data = State & { accounts: Record<string, string>; identities?: Record<string, string> }
export type Store = {
  read: () => Promise<{ version: number; data: Data | null }>
  write: (version: number, data: Data) => Promise<boolean>
}
export function start(): Data {
  return { ...blank(), accounts: {}, identities: {}, profiles: {} }
}
export async function digest(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}
export function secret() {
  return (
    'gb_' +
    Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => n.toString(16).padStart(2, '0')).join(
      '',
    )
  )
}

export async function service(a: Action, db: Store, adminHash: string, provider?: Provider) {
  check(a && typeof a.type === 'string', 'Choose an action.')
  if (a.type === 'authConfig') return { config: provider?.config || null }
  const signup = a.type === 'signup',
    link = a.type === 'link'
  check(!a.idToken || provider, 'Email sign-in is unavailable.')
  const identity = provider && a.idToken ? await provider.verify(a.idToken) : undefined
  if (provider && signup) check(identity, 'Sign in and verify your email before creating a profile.')
  if (link || a.type === 'identify') check(identity, 'Sign in to continue.')
  const key = signup && !identity ? secret() : String(a.key || '').trim()
  if (!identity || link) check(/^gb_[a-f0-9]{48}$/.test(key), 'Enter the complete private sign-in key.')
  const hash = key ? await digest(key) : ''
  for (let attempt = 0; attempt < 5; attempt++) {
    const { version, data } = await db.read()
    const state = data || start()
    const ids = (state.identities ??= {})
    const linked = identity ? ids[identity.uid] : undefined
    let user = identity && !link ? linked : state.accounts[hash]
    let result: string | undefined
    if (a.type === 'identify' && !linked) return { needsProfile: true }
    if (signup) {
      check(!linked, 'This login already has a profile. Sign in instead.')
      check(state.people.length < 500, 'Pilot registration is full.')
      user = register(state, a.role, a.name, a.shop).id
      if (identity) ids[identity.uid] = user
      else state.accounts[hash] = user
    } else if (link) {
      check(
        user && user !== 'owner' && identity && !linked && !Object.values(ids).includes(user),
        'Use an unlinked parent or shop key and a new login.',
      )
      ids[identity.uid] = user
      delete state.accounts[hash]
    } else if (!identity && adminHash && hash === adminHash) {
      user = 'owner'
      if (!state.people.some((p) => p.id === user))
        state.people.push({
          id: user,
          name: 'Administrator',
          role: 'admin',
          verified: true,
          blocked: false,
        })
    }
    check(user, identity ? 'Session expired. Sign in again.' : 'Sign-in key not recognised.')
    const readOnly = a.type === 'view' || a.type === 'identify'
    if (!readOnly && !signup && !link) result = change(state, user, a)
    const view = project(state, user, typeof a.invite === 'string' ? a.invite : '')
    view.linked = !!identity
    if (readOnly || (await db.write(version, state)))
      return { view, result, key: signup && !identity ? key : undefined }
  }
  throw new ValidationError('Another parent just updated this basket. Refresh and try again.')
}
export function serve(db: Store, adminHash: string, provider?: Provider) {
  return async (req: Request) => {
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { headers, status })
    if (req.method !== 'POST') return send({ error: 'Use a JSON POST request.' }, 405)
    if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
      return send({ error: 'Use JSON.' }, 415)
    if (req.headers.get('sec-fetch-site') === 'cross-site')
      return send({ error: 'Open GroupBasket directly.' }, 403)
    if (Number(req.headers.get('content-length')) > 36000)
      return send({ error: 'Request too large.' }, 413)
    try {
      const body = await req.text()
      if (body.length > 36000) return send({ error: 'Request too large.' }, 413)
      let action
      try {
        action = JSON.parse(body)
      } catch {
        return send({ error: 'Invalid request.' }, 400)
      }
      return send(await service(action, db, adminHash, provider))
    } catch (e) {
      if (e instanceof ValidationError) return send({ error: e.message }, 400)
      return send({ error: 'Service temporarily unavailable. Please retry.' }, 503)
    }
  }
}
