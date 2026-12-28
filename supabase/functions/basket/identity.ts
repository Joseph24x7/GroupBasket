import { check, ValidationError } from './engine.ts'

export type Identity = { uid: string; email: string }
export type Provider = {
  config: { apiKey: string; appId: string; projectId: string; authDomain: string; google: boolean }
  verify: (token: string) => Promise<Identity>
}

function claimsFrom(token: string) {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) throw Error()
    const raw = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))))
  } catch {
    throw new ValidationError('Session expired. Sign in again.')
  }
}

// Only Firebase's authenticated account lookup is trusted. Decoding a JWT is not verification.
export function firebase(raw?: string, request: typeof fetch = fetch): Provider | undefined {
  if (!raw) return
  let config
  try {
    const { apiKey, appId, projectId, authDomain, google } = JSON.parse(raw)
    if (!apiKey || !appId || !projectId || authDomain !== projectId + '.firebaseapp.com') return
    config = { apiKey, appId, projectId, authDomain, google: google === true }
  } catch {
    return
  }
  const { projectId, apiKey, google } = config
  return {
    config,
    async verify(token) {
      const expired = 'Session expired. Sign in again.'
      check(typeof token === 'string' && token.length < 12000, expired)
      const c = claimsFrom(token)
      const now = Date.now() / 1000
      check(
        c?.aud === projectId &&
          c.iss === 'https://securetoken.google.com/' + projectId &&
          Number.isSafeInteger(c.exp) &&
          c.exp > now &&
          c.iat <= now + 60 &&
          c.auth_time <= now + 60 &&
          typeof c.sub === 'string' &&
          c.sub.length > 0 &&
          c.sub.length <= 128 &&
          !c.firebase?.tenant &&
          (c.firebase?.sign_in_provider === 'password' ||
            (google && c.firebase?.sign_in_provider === 'google.com')),
        expired,
      )
      const res = await request(
        'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: token }),
          signal: AbortSignal.timeout(8000),
        },
      )
      if (res.status === 400 || res.status === 401) throw new ValidationError(expired)
      if (!res.ok) throw Error('Authentication service unavailable')
      const { users } = (await res.json()) as { users?: any[] }
      const account = users?.[0]
      check(
        account &&
          account.localId === c.sub &&
          !account.disabled &&
          Number(account.validSince || 0) <= c.auth_time,
        expired,
      )
      check(
        account.email &&
          account.emailVerified === true &&
          c.email_verified === true &&
          c.email === account.email,
        'Verify your email, then sign in again.',
      )
      return { uid: 'firebase:' + projectId + ':' + account.localId, email: account.email }
    },
  }
}
