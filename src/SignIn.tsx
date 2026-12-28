import { useEffect, useState, type FormEvent } from 'react'
import { KeyRound, Store, UsersRound, ArrowLeft, MailCheck } from 'lucide-react'
import { authError, connection, credentials, endSession, idToken, request } from './auth'
import type { View } from '../supabase/functions/basket/engine.ts'

type Props = {
  initial: string
  invite: string
  complete: (view: View, key?: string, fresh?: boolean) => void
  lock: (busy: boolean) => void
}
export function SignIn({ initial, invite, complete, lock }: Props) {
  const [mode, setMode] = useState(initial)
  const [online, ready] = useState<boolean>()
  const [google, enableGoogle] = useState(false)
  const [role, setRole] = useState('parent')
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState('')
  const [notice, notify] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  useEffect(() => {
    let alive = true
    connection()
      .then((session) => {
        if (!alive) return
        ready(!!session)
        enableGoogle(!!session?.google)
        if (!session) setMode(initial === 'signup' ? 'legacy' : 'key')
      })
      .catch(() => {
        if (alive) {
          ready(false)
          setMode('key')
          warn('Email sign-in is unavailable. Use your key or reopen this window.')
        }
      })
    return () => {
      alive = false
    }
  }, [])
  function go(next: string) {
    if (mode === 'setup' || mode === 'link') if (next !== 'link' && next !== 'setup') void endSession()
    setMode(next)
    warn('')
    notify('')
  }
  const setup = mode === 'setup' || mode === 'legacy',
    isKey = mode === 'key' || mode === 'link'
  const register = mode === 'signup'
  const titles: Record<string, string> = {
    signup: 'Create your account',
    login: 'Welcome back',
    reset: 'Reset your password',
    key: 'Sign in with your key',
    setup: 'Set up your profile',
    legacy: 'Create your account',
    link: 'Keep your existing orders',
  }
  const submit: Record<string, string> = {
    signup: 'Send verification email',
    login: 'Sign in',
    reset: 'Send reset link',
    key: 'Sign in',
    setup: 'Create profile',
    legacy: 'Create account',
    link: 'Switch my account to email',
  }
  async function run(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault()
    if (busy) return
    const f = e ? (Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>) : {}
    setBusy(true)
    lock(true)
    warn('')
    notify('')
    try {
      if (setup || isKey) {
        const action = setup
          ? {
              type: 'signup',
              name: f.name,
              role,
              shop: role === 'shop' ? { name: f.store, area: f.area, upi: f.upi.trim() } : undefined,
            }
          : { type: mode === 'link' ? 'link' : 'view', key: f.key.trim() }
        const result = await request({
          ...action,
          invite,
          idToken: mode === 'link' || mode === 'setup' ? await idToken() : undefined,
        })
        complete(result.view, result.key || (mode === 'key' ? f.key.trim() : undefined), !!result.key)
        return
      }
      const msg = await credentials(e ? mode : 'google', email.trim(), f.password)
      if (msg) {
        go('login')
        notify(msg)
        return
      }
      const result = await request({ type: 'identify', idToken: await idToken(), invite })
      if (result.needsProfile) {
        const auth = (await connection())!.auth
        setName(auth.currentUser?.displayName?.slice(0, 42) || '')
        go('setup')
      } else complete(result.view)
    } catch (err) {
      warn(authError(err))
    } finally {
      setBusy(false)
      lock(false)
    }
  }
  if (online === undefined)
    return (
      <p className="auth-loading" role="status">
        Opening sign-in…
      </p>
    )
  return (
    <>
      <h2 id="auth-title">{titles[mode]}</h2>
      <form
        key={mode}
        className="stack"
        onSubmit={run}
        inert={busy}
        aria-busy={busy}
        onInput={() => warn('')}
      >
        {setup ? (
          <>
            {mode === 'setup' && (
              <>
                <p className="hint">
                  Use your existing key to keep your orders, or create a new profile below.
                </p>
                <button type="button" className="outline" onClick={() => go('link')}>
                  <KeyRound /> I already have a GroupBasket key
                </button>
              </>
            )}
            <div className="switch">
              {['parent', 'shop'].map((r, i) => (
                <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)}>
                  {i ? <Store /> : <UsersRound />}
                  {i ? 'Shopkeeper' : 'Parent'}
                </button>
              ))}
            </div>
            <label>
              Your display name
              <input
                required
                maxLength={42}
                defaultValue={name}
                name="name"
                placeholder="Adult’s name or nickname"
              />
            </label>
            {role === 'shop' && (
              <>
                <label>
                  Shop name
                  <input required name="store" maxLength={80} />
                </label>
                <label>
                  Pickup area
                  <input required name="area" maxLength={80} />
                </label>
                <label>
                  Merchant UPI ID
                  <input required name="upi" maxLength={151} placeholder="shop@bank" />
                </label>
                <small>Admin verification is required before selling.</small>
              </>
            )}
            {mode === 'legacy' && (
              <p className="hint">Save your private key. Lost keys cannot be recovered.</p>
            )}
          </>
        ) : isKey ? (
          <>
            <label>
              Private sign-in key
              <input
                type="password"
                required
                name="key"
                placeholder="gb_…"
                autoComplete="off"
                maxLength={60}
              />
            </label>
            <p className="hint">
              {mode === 'link'
                ? 'Your orders, account type and shop verification will move to this login. Your old key will stop working.'
                : 'Use one complete key. Administrators can sign in here.'}
            </p>
          </>
        ) : (
          <>
            {google && mode !== 'reset' && (
              <button type="button" className="outline" onClick={() => void run()}>
                Continue with Google
              </button>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
              />
            </label>
            {mode !== 'reset' && (
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  required
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={register ? 8 : 1}
                  placeholder={register ? 'At least 8 characters' : ''}
                />
              </label>
            )}
            {mode === 'login' && (
              <button type="button" className="link" onClick={() => go('reset')}>
                Forgot password?
              </button>
            )}
          </>
        )}
        {notice && (
          <p className="auth-notice" role="status">
            <MailCheck />
            {notice}
          </p>
        )}
        {error && (
          <div id="auth-error" role="alert">
            {error}
          </div>
        )}
        <button disabled={busy}>{busy ? 'Please wait…' : submit[mode]}</button>
        {mode === 'login' || register ? (
          <>
            <button type="button" className="link" onClick={() => go(register ? 'login' : 'signup')}>
              {register ? 'Already registered? Sign in' : 'New here? Create an account'}
            </button>
            <button type="button" className="key-entry" onClick={() => go('key')}>
              <KeyRound /> Admin or existing sign-in key
            </button>
          </>
        ) : (
          <button
            type="button"
            className="link"
            onClick={() =>
              go(mode === 'link' ? 'setup' : online ? 'login' : mode === 'key' ? 'legacy' : 'key')
            }
          >
            <ArrowLeft />
            {mode === 'link'
              ? 'Back to profile'
              : !online && mode === 'key'
                ? 'Create account'
                : 'Back to sign in'}
          </button>
        )}
      </form>
    </>
  )
}
