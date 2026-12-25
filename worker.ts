import { serve } from './supabase/functions/basket/service.ts'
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
    return serve(
      {
        async read() {
          let row = await env.DB.prepare('SELECT version,data FROM pilot WHERE id=1').first()
          return { version: row.version, data: JSON.parse(row.data) }
        },
        async write(v, data) {
          let res = await env.DB.prepare(
            'UPDATE pilot SET version=version+1,data=? WHERE id=1 AND version=?',
          )
            .bind(JSON.stringify(data), v)
            .run()
          return res.meta.changes === 1
        },
      },
      env.ADMIN_KEY_HASH || OWNER_DIGEST,
    )(req)
  },
}
