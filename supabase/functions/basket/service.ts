import { blank, change, check, project, register, type State, type Action } from './engine.ts'

export type Data = State & { accounts: Record<string, string> }
export type Store = {
  read: () => Promise<{ version: number; data: Data | null }>
  write: (version: number, data: Data) => Promise<boolean>
}
export function start(): Data {
  return { ...blank(), accounts: {} }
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

export async function service(a: Action, db: Store, adminHash: string) {
  const signup = a.type === 'signup',
    key = signup ? secret() : String(a.key || '')
  check(/^gb_[a-f0-9]{48}$/.test(key), 'Enter the complete private sign-in key.')
  const hash = await digest(key)
  for (let attempt = 0; attempt < 5; attempt++) {
    const { version, data } = await db.read()
    const state = data || start()
    // Reserve storage for completing orders, moderation and refunds in this small pilot.
    if (['signup', 'create', 'join', 'chat', 'product'].includes(a.type)) {
      check(
        new TextEncoder().encode(JSON.stringify(state)).length < 1250000,
        'Pilot storage is nearly full. Contact the administrator before adding more data.',
      )
    }
    let user = state.accounts[hash],
      result: string | undefined
    if (signup) {
      check(state.people.length < 500, 'Pilot registration is full.')
      const p = register(state, a.role, a.name, a.shop)
      user = p.id
      state.accounts[hash] = p.id
    } else if (hash === adminHash) {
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
    check(user, 'Sign-in key not recognised.')
    if (a.type !== 'view' && !signup) result = change(state, user, a)
    const view = project(state, user, typeof a.invite === 'string' ? a.invite : '')
    if (a.type === 'view' || (await db.write(version, state)))
      return { view, result, key: signup ? key : undefined }
  }
  throw new Error('Another parent just updated this basket. Refresh and try again.')
}
export function serve(db: Store, adminHash: string) {
  return async (req: Request) => {
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'X-Content-Type-Options': 'nosniff',
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      check(
        req.method === 'POST' && req.headers.get('content-type')?.startsWith('application/json'),
        'Use a JSON POST request.',
      )
      const body = await req.text()
      check(body.length <= 12000, 'Request too large.')
      const res = await service(JSON.parse(body), db, adminHash)
      return new Response(JSON.stringify(res), { headers })
    } catch (e) {
      const msg =
        e instanceof Error && e.constructor === Error
          ? e.message
          : 'Request unavailable. Please try again.'
      return new Response(JSON.stringify({ error: msg }), { status: 400, headers })
    }
  }
}
