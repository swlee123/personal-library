import 'server-only'
import { randomBytes } from 'node:crypto'
import { STATUSES, type Project, type ProjectText } from '../projects'
import { isId, query } from './db'
import { ownerOnly, requireOwner } from './session'

const FIELDS = 'id, title, status, summary, url, body, share_token as "shareToken", updated_at as "updatedAt"'

export async function allProjects() {
  await requireOwner('/projects')
  return query<Project>(`select ${FIELDS} from projects order by array_position(array['active', 'idea', 'paused', 'done'], status), updated_at desc`)
}

export async function projectById(id: string) {
  await requireOwner(`/projects/${id}`)
  if (!isId(id)) return undefined
  const [project] = await query<Project>(`select ${FIELDS} from projects where id = $1`, [id])
  return project
}

/** The only way for a visitor to see a project. The token cannot be guessed, and stops working when sharing stops. */
export async function sharedProject(token: string) {
  const [project] = await query<ProjectText>('select title, status, summary, url, body from projects where share_token = $1', [token])
  return project
}

export async function createProject() {
  await ownerOnly()
  const [{ id }] = await query<{ id: string }>('insert into projects default values returning id')
  return id
}

export async function saveProject(id: string, { title, status, summary, url, body }: ProjectText) {
  await ownerOnly()
  if (!(status in STATUSES)) throw new Error('Unknown status')
  if (url && !/^https?:\/\//.test(url)) throw new Error('Not a web address')
  await query(
    'update projects set title = $2, status = $3, summary = $4, url = $5, body = $6, updated_at = now() where id = $1',
    [id, title.trim(), status, summary.trim(), url, body],
  )
}

export async function shareProject(id: string) {
  await ownerOnly()
  const token = randomBytes(24).toString('base64url')
  await query('update projects set share_token = $2 where id = $1', [id, token])
  return token
}

export async function stopSharingProject(id: string) {
  await ownerOnly()
  await query('update projects set share_token = null where id = $1', [id])
}

export async function deleteProject(id: string) {
  await ownerOnly()
  await query('delete from projects where id = $1', [id])
}
