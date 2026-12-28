import 'server-only'
import type { Item } from '../library'
import { query } from './db'
import { requireOwner } from './session'

export async function libraryItems() {
  await requireOwner('/library')
  return query<Item>(
    `select id, shelf, title, by, url, to_char(added_at, 'YYYY-MM-DD') as "addedAt", minutes, summary, points, note, tags, sample from library_items order by added_at desc, id`,
  )
}
