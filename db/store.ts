import { ddl, empty, flatten, quote, restore, schema, tables, type Rows, type Row } from './model.ts'
import { start, type Data, type Store } from '../supabase/functions/basket/service.ts'

type Sql = { bind: (...args: (string | number)[]) => Sql; first: () => Promise<Row | null> }
export type Database = {
  prepare: (query: string) => Sql
  batch: (statements: Sql[]) => Promise<{ results: Row[]; meta: { changes: number } }[]>
}

const guard = 'EXISTS (SELECT 1 FROM gb_revision WHERE id=1 AND writer=?)'
// D1 batches are transactions. Every write checks the nonce set by the winning revision update.
function changes(db: Database, before: Rows, after: Rows, writer: string) {
  const deletes: Sql[] = [],
    upserts: Sql[] = []
  for (const table of tables) {
    const columns = Object.keys(schema[table]),
      pk = columns[0]
    const old = new Map(before[table].map((r) => [r[pk], r]))
    const changed = after[table].filter((r) => {
      const prior = old.get(r[pk])
      old.delete(r[pk])
      return !prior || columns.some((k) => r[k] !== prior[k])
    })
    if (old.size)
      deletes.unshift(
        db
          .prepare(
            'DELETE FROM ' +
              table +
              ' WHERE ' +
              quote(pk) +
              ' IN (SELECT value FROM json_each(?)) AND ' +
              guard,
          )
          .bind(JSON.stringify([...old.keys()]), writer),
      )
    if (!changed.length) continue
    const sql =
      'INSERT INTO ' +
      table +
      ' (' +
      columns.map(quote).join(',') +
      ') SELECT ' +
      columns.map((k) => "json_extract(value,'$." + k + "')").join(',') +
      ' FROM json_each(?) WHERE ' +
      guard +
      ' ON CONFLICT(' +
      quote(pk) +
      ') DO UPDATE SET ' +
      columns
        .slice(1)
        .map((k) => quote(k) + '=excluded.' + quote(k))
        .join(',')
    for (let i = 0; i < changed.length; i += 80)
      upserts.push(db.prepare(sql).bind(JSON.stringify(changed.slice(i, i + 80)), writer))
  }
  return [...deletes, ...upserts]
}
const exists = (db: Database, table: string) =>
  db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(table).first()
export async function migrate(db: Database) {
  if (await exists(db, 'gb_revision')) return
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const legacy = await exists(db, 'pilot')
      const row = legacy ? await db.prepare('SELECT version,data FROM pilot WHERE id=1').first() : null
      if (legacy && !row) throw Error('Missing pilot row')
      const data: Data = row?.data ? JSON.parse(row.data) : start()
      const writer = crypto.randomUUID()
      const statements = ddl.map((q) => db.prepare(q))
      // A stale snapshot must fail the NOT NULL check and roll the whole migration back.
      statements.push(
        row
          ? db
              .prepare(
                'INSERT INTO gb_revision VALUES(1,(SELECT version FROM pilot WHERE id=1 AND version=?),?)',
              )
              .bind(row.version, writer)
          : db.prepare('INSERT INTO gb_revision VALUES(1,0,?)').bind(writer),
      )
      statements.push(...changes(db, empty(), flatten(data), writer))
      if (legacy) statements.push(db.prepare('ALTER TABLE pilot RENAME TO pilot_v1_backup'))
      await db.batch(statements)
      return
    } catch (error) {
      if (await exists(db, 'gb_revision')) return
      if (attempt === 2) throw error
    }
  }
}
export function relational(db: Database): Store {
  // One store per request, including retries. Never share a user's snapshot across requests.
  let prior: Rows | undefined
  let revision: number
  return {
    async read() {
      if (!prior) await migrate(db)
      const [version, ...result] = await db.batch([
        db.prepare('SELECT version FROM gb_revision WHERE id=1'),
        ...tables.map((t) => db.prepare('SELECT * FROM ' + t)),
      ])
      revision = version.results[0].version
      const snapshot = empty()
      tables.forEach((t, i) => {
        snapshot[t] = result[i].results
      })
      prior = snapshot
      return { version: revision, data: restore(snapshot) }
    },
    async write(version, data) {
      if (!prior || version !== revision) return false
      const writer = crypto.randomUUID()
      const after = flatten(data)
      const [res] = await db.batch([
        db
          .prepare('UPDATE gb_revision SET version=version+1,writer=? WHERE id=1 AND version=?')
          .bind(writer, version),
        ...changes(db, prior, after, writer),
      ])
      if (res.meta.changes !== 1) return false
      prior = after
      revision++
      return true
    },
  }
}
