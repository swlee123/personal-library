import 'server-only'
import { get, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isId, query } from './db'
import { isOwner, ownerOnly } from './session'

/** No SVG, because it can carry scripts. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
/** Vercel refuses larger requests. */
export const LARGEST_IMAGE = 4 * 1024 * 1024

const LOCAL = '.images'
const onVercel = !!process.env.VERCEL

export async function saveImage(file: File) {
  await ownerOnly()
  const id = randomUUID()
  if (onVercel) await put(id, file, { access: 'private', contentType: file.type })
  else {
    await mkdir(LOCAL, { recursive: true })
    await writeFile(join(LOCAL, id), Buffer.from(await file.arrayBuffer()))
  }
  await query('insert into images (id, type) values ($1, $2)', [id, file.type])
  return id
}

/** Visitors can see an image only while something they can read shows it. */
async function isVisible(id: string) {
  if (await isOwner()) return true
  const rows = await query(
    `select 1 from writings where published_at is not null and position($1 in body) > 0
     union all select 1 from projects where share_token is not null and position($1 in body) > 0 limit 1`,
    [`/images/${id}`],
  )
  return rows.length > 0
}

export async function openImage(id: string) {
  if (!isId(id) || !(await isVisible(id))) return undefined
  const [image] = await query<{ type: string }>('select type from images where id = $1', [id])
  if (!image) return undefined
  if (!onVercel) return { type: image.type, data: new Uint8Array(await readFile(join(LOCAL, id))) }
  const stored = await get(id, { access: 'private' })
  return stored?.statusCode === 200 ? { type: image.type, data: stored.stream } : undefined
}
