// Match the D1 interface against SQLite for development and integration tests.
export function local(sql) {
  sql.exec('PRAGMA foreign_keys=ON')
  function statement(query, args = []) {
    return {
      query,
      args,
      bind(...values) {
        return statement(query, values)
      },
      async first() {
        return sql.prepare(query).get(...args) ?? null
      },
    }
  }
  return {
    prepare: statement,
    async batch(statements) {
      sql.exec('BEGIN IMMEDIATE')
      try {
        const result = statements.map(({ query, args }) => {
          const st = sql.prepare(query)
          if (query.startsWith('SELECT')) return { results: st.all(...args), meta: { changes: 0 } }
          return { results: [], meta: { changes: st.run(...args).changes } }
        })
        sql.exec('COMMIT')
        return result
      } catch (error) {
        sql.exec('ROLLBACK')
        throw error
      }
    },
  }
}
