import 'server-only'
import { slugify } from '../slug'
import { isId, query } from './db'
import { ownerOnly, requireOwner } from './session'

export type WritingStatus = 'draft' | 'published' | 'archived'
export interface WritingText { title: string; subject: string; body: string }
export interface WritingLink { slug: string; title: string; subject: string; publishedAt: Date }
export interface Writing extends WritingText { id: string; slug: string | null; status: WritingStatus; publishedAt: Date | null }
export type WritingRow = Omit<Writing, 'body'> & { updatedAt: Date }

const FIELDS = 'id, title, subject, body, slug, status, published_at as "publishedAt"'

export const publishedWritings = () =>
  query<WritingLink>(`select slug, title, subject, published_at as "publishedAt" from writings where status = 'published' order by published_at desc`)

export async function publishedWriting(slug: string) {
  const [writing] = await query<Writing>(`select ${FIELDS} from writings where slug = $1 and status = 'published'`, [slug])
  return writing
}

export async function allWritings() {
  await requireOwner('/write')
  return query<WritingRow>('select id, title, subject, slug, status, published_at as "publishedAt", updated_at as "updatedAt" from writings order by coalesce(published_at, updated_at) desc')
}

/** Every subject used so far, to pick from while writing. */
export async function subjects() {
  await ownerOnly()
  const rows = await query<{ subject: string }>(`select distinct subject from writings where subject <> '' order by subject`)
  return rows.map((row) => row.subject)
}

export async function writingById(id: string) {
  await requireOwner(`/write/${id}`)
  if (!isId(id)) return undefined
  const [writing] = await query<Writing>(`select ${FIELDS} from writings where id = $1`, [id])
  return writing
}

export async function createWriting() {
  await ownerOnly()
  const [{ id }] = await query<{ id: string }>('insert into writings default values returning id')
  return id
}

export async function saveWriting(id: string, { title, subject, body }: WritingText) {
  await ownerOnly()
  await query('update writings set title = $2, subject = $3, body = $4, updated_at = now() where id = $1', [id, title.trim(), subject.trim(), body])
}

/** The address is chosen the first time and then kept, so shared links go on working. */
export async function publishWriting(id: string) {
  await ownerOnly()
  const [writing] = await query<{ title: string; slug: string | null }>('select title, slug from writings where id = $1', [id])
  const base = slugify(writing.title)
  let slug = writing.slug ?? base
  for (let n = 2; !writing.slug && (await query('select 1 from writings where slug = $1', [slug])).length; n++) slug = `${base}-${n}`
  await query(`update writings set slug = $2, status = 'published', published_at = coalesce(published_at, now()) where id = $1`, [id, slug])
  return slug
}

/** Takes it off the site. Publishing again brings back the same address and date. */
export async function archiveWriting(id: string) {
  await ownerOnly()
  await query(`update writings set status = 'archived' where id = $1`, [id])
}

export async function deleteWriting(id: string) {
  await ownerOnly()
  await query('delete from writings where id = $1', [id])
}
