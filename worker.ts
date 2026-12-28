import { serve } from './supabase/functions/basket/service.ts'
import { relational } from './db/store.ts'
import { firebase } from './supabase/functions/basket/identity.ts'
declare const OWNER_DIGEST: string
export default {
  async fetch(req: Request, env: any) {
    const url = new URL(req.url)
    if (url.pathname !== '/api') return env.ASSETS.fetch(req)
    if (!env.DB)
      return Response.json(
        { error: 'The database is being connected. Please try again shortly.' },
        { status: 503 },
      )
    const store = relational(env.DB)
    const provider = firebase(env.FIREBASE_PUBLIC_CONFIG)
    if (req.method === 'GET' && url.searchParams.has('health')) {
      const headers = { 'Cache-Control': 'no-store' }
      try {
        await store.read()
        return Response.json(
          {
            schema: 2,
            email: !!provider,
            google: !!provider?.config.google,
            admin: !!(env.ADMIN_KEY_HASH || OWNER_DIGEST),
          },
          { headers },
        )
      } catch {
        return Response.json({ error: 'Database not ready.' }, { status: 503, headers })
      }
    }
    return serve(store, env.ADMIN_KEY_HASH || OWNER_DIGEST, provider)(req)
  },
}
