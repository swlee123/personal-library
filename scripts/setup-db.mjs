// Creates the tables that are missing. A new library starts with sample items.
import { readFileSync } from 'node:fs'
import pg from 'pg'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
await db.connect()
const { rows } = await db.query(`select to_regclass('library_items') is null as "isNew"`)
await db.query(read('db/schema.sql'))
if (rows[0].isNew) {
  for (const i of JSON.parse(read('content/sample_library.json'))) {
    await db.query(
      `insert into library_items (id, shelf, title, by, url, added_at, minutes, summary, points, note, tags, sample)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true)`,
      [i.id, i.shelf, i.title, i.by, i.url, i.addedAt, i.minutes, i.summary, i.points, i.note, i.tags],
    )
  }
}
await db.end()
console.log('Database ready')
