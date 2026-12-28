import { initializeApp } from 'firebase/app'
import {
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  type Auth,
} from 'firebase/auth'

export const sessionMarker = 'firebase'
export const endpoint = import.meta.env.VITE_BASKET_API || './api'
let pending: Promise<{ auth: Auth; google: boolean } | null> | undefined

export async function request(data: unknown) {
  const res = await fetch(endpoint, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(18000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('The shared server is unavailable. Try again later.')
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Please try again.')
  return result
}
async function connect() {
  const { config } = await request({ type: 'authConfig' })
  if (!config) return null
  const { google, ...options } = config
  const auth = initializeAuth(initializeApp(options), {
    persistence: browserSessionPersistence,
    ...(google ? { popupRedirectResolver: browserPopupRedirectResolver } : {}),
  })
  await auth.authStateReady()
  return { auth, google: !!google }
}
export function connection() {
  if (!pending)
    pending = connect().catch((e) => {
      pending = undefined
      throw e
    })
  return pending
}
export async function idToken() {
  const session = await connection()
  if (!session?.auth.currentUser) throw Error('Session expired. Sign in again.')
  return session.auth.currentUser.getIdToken()
}
export async function endSession() {
  if (pending) {
    const session = await pending
    if (session) await signOut(session.auth)
  }
}
export async function credentials(mode: string, email: string, password: string) {
  const session = await connection()
  if (!session) throw Error('Sign-in is unavailable.')
  const { auth } = session
  const settings = { url: location.origin + location.pathname }
  if (mode === 'reset') {
    await sendPasswordResetEmail(auth, email, settings)
    return 'If that address has an account, check your inbox for a password reset link.'
  }
  const result =
    mode === 'google'
      ? await signInWithPopup(auth, new GoogleAuthProvider())
      : mode === 'signup'
        ? await createUserWithEmailAndPassword(auth, email, password)
        : await signInWithEmailAndPassword(auth, email, password)
  if (!result.user.emailVerified) {
    try {
      await sendEmailVerification(result.user, settings)
    } finally {
      await signOut(auth)
    }
    return 'Check your inbox and spam folder. Verify your email, then return here and sign in.'
  }
  return ''
}
export function authError(error: unknown) {
  const code = (error as { code?: string })?.code
  if (code) {
    const errors: Record<string, string> = {
      'auth/invalid-credential': 'Check your email and password or reset your password.',
      'auth/invalid-email': 'Enter a valid email address.',
      'auth/too-many-requests': 'Too many attempts. Please wait before trying again.',
      'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
      'auth/popup-blocked': 'Allow pop-ups for GroupBasket to continue.',
      'auth/email-already-in-use': 'Try signing in or resetting your password.',
      'auth/weak-password': 'Choose a longer, stronger password.',
      'auth/network-request-failed': 'Check your internet connection and retry.',
    }
    return errors[code] || 'Unable to sign in. Please try again.'
  }
  return error instanceof Error ? error.message : 'Please try again.'
}
