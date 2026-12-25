import { serve, type Store } from './service.ts'
const base = Deno.env.get('SUPABASE_URL') + '/rest/v1/pilot?id=eq.1'
const token = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const headers = {
  apikey: token,
  Authorization: 'Bearer ' + token,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
}
const db: Store = {
  async read() {
    const r = await fetch(base, { headers })
    if (!r.ok) throw Error('Database unavailable.')
    return (await r.json())[0]
  },
  async write(v, data) {
    const r = await fetch(base + '&version=eq.' + v, {
      headers,
      method: 'PATCH',
      body: JSON.stringify({ version: v + 1, data }),
    })
    if (!r.ok) throw Error('Could not save this change.')
    return (await r.json()).length === 1
  },
}
Deno.serve(serve(db, Deno.env.get('ADMIN_KEY_HASH') || ''))
