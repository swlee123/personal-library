import 'server-only'
import { Pool, type QueryResultRow } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 })
// Neon drops idle connections when it goes to sleep. Unheard, that would stop the server; the pool opens a new one by itself.
pool.on('error', () => {})

export async function query<Row extends QueryResultRow>(text: string, values: unknown[] = []) {
  return (await pool.query<Row>(text, values)).rows
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** Ids come from the address bar, and Postgres refuses to compare a malformed one. */
export const isId = (id: string) => UUID.test(id)
