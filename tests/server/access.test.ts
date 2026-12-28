import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

const db = new PGlite()
const session = vi.hoisted(() => ({ owner: true }))

vi.mock('../../src/server/db', async () => ({
  query: async (text: string, values?: unknown[]) => (await db.query(text, values)).rows,
  isId: (id: string) => /^[0-9a-f-]{36}$/.test(id),
}))
vi.mock('../../src/server/session', () => {
  const check = async () => { if (!session.owner) throw new Error('refused') }
  return { isOwner: async () => session.owner, ownerOnly: check, requireOwner: check }
})
const stored = vi.hoisted(() => new Map<string, Uint8Array>())
vi.mock('node:fs/promises', () => ({
  mkdir: async () => {}, writeFile: async (path: string, data: Uint8Array) => { stored.set(path, data) }, readFile: async (path: string) => stored.get(path),
}))

const writings = await import('../../src/server/writings')
const projects = await import('../../src/server/projects')
const images = await import('../../src/server/images')
const { libraryItems } = await import('../../src/server/library_items')

const text = { title: 'Boat', status: 'active', summary: 'A small one', url: '', body: '' } as const
const asVisitor = async <T>(work: () => Promise<T>) => {
  session.owner = false
  return work().finally(() => { session.owner = true })
}

beforeAll(async () => { await db.exec(readFileSync('db/schema.sql', 'utf8')) })
beforeEach(async () => { await db.exec('truncate writings, projects, images') })

test('a visitor is refused every private read and every change', async () => {
  const writing = await writings.createWriting()
  const project = await projects.createProject()
  const file = new File(['x'], 'x.png', { type: 'image/png' })
  const attempts = [
    writings.allWritings, writings.subjects, writings.createWriting, () => writings.writingById(writing), () => writings.saveWriting(writing, { title: 'a', subject: '', body: 'b' }),
    () => writings.publishWriting(writing), () => writings.archiveWriting(writing), () => writings.deleteWriting(writing),
    projects.allProjects, projects.createProject, () => projects.projectById(project), () => projects.saveProject(project, text),
    () => projects.shareProject(project), () => projects.stopSharingProject(project), () => projects.deleteProject(project),
    () => images.saveImage(file), libraryItems,
  ]
  for (const attempt of attempts) await expect(asVisitor<unknown>(attempt)).rejects.toThrow('refused')
  expect(await writings.writingById(writing)).toMatchObject({ title: '', status: 'draft' })
  expect(await projects.projectById(project)).toMatchObject({ title: '', shareToken: null })
})

describe('writings', () => {
  const write = async (title: string, body = '', subject = '') => {
    const id = await writings.createWriting()
    await writings.saveWriting(id, { title, subject, body })
    return id
  }

  test('a writing is public only while it is published, and comes back as it was', async () => {
    const id = await write('First light', 'Hello')
    expect(await asVisitor(writings.publishedWritings)).toEqual([])
    const slug = await writings.publishWriting(id)
    expect(await asVisitor(() => writings.publishedWriting(slug))).toMatchObject({ title: 'First light', body: 'Hello' })
    await writings.archiveWriting(id)
    expect(await asVisitor(() => writings.publishedWriting(slug))).toBeUndefined()
    expect(await asVisitor(writings.publishedWritings)).toEqual([])
    const archived = await writings.writingById(id)
    expect(archived).toMatchObject({ status: 'archived', body: 'Hello' })
    expect(await writings.publishWriting(id)).toBe(slug)
    expect(await writings.publishedWriting(slug)).toMatchObject({ publishedAt: archived!.publishedAt })
  })

  test('visitors see the subjects of published writings, the owner can reuse them all', async () => {
    await writings.publishWriting(await write('Bread', '', ' food '))
    await write('Secret', '', 'plans')
    expect(await asVisitor(writings.publishedWritings)).toMatchObject([{ title: 'Bread', subject: 'food' }])
    expect(await writings.subjects()).toEqual(['food', 'plans'])
  })

  test('addresses are unique, readable in any script, and survive a new title', async () => {
    const id = await write('我的笔记')
    expect(await writings.publishWriting(id)).toBe('我的笔记')
    expect(await writings.publishWriting(await write('我的笔记'))).toBe('我的笔记-2')
    await writings.saveWriting(id, { title: 'Renamed', subject: '', body: '' })
    expect(await writings.publishWriting(id)).toBe('我的笔记')
  })
})

describe('projects', () => {
  test('a shared link opens one project until sharing stops', async () => {
    const id = await projects.createProject()
    await projects.saveProject(id, text)
    const token = await projects.shareProject(id)
    expect(await asVisitor(() => projects.sharedProject(token))).toMatchObject({ title: 'Boat' })
    expect(await asVisitor(() => projects.sharedProject('null'))).toBeUndefined()
    await projects.stopSharingProject(id)
    expect(await asVisitor(() => projects.sharedProject(token))).toBeUndefined()
  })

  test('refuses a link that could run a script', async () => {
    await expect(projects.saveProject(await projects.createProject(), { ...text, url: 'javascript:alert(1)' })).rejects.toThrow()
  })
})

test('a picture is visible to visitors only while something they can read shows it', async () => {
  const image = await images.saveImage(new File(['x'], 'x.png', { type: 'image/png' }))
  const seen = () => asVisitor(() => images.openImage(image))
  expect(await images.openImage(image)).toMatchObject({ type: 'image/png' })
  expect(await seen()).toBeUndefined()

  const writing = await writings.createWriting()
  await writings.saveWriting(writing, { title: 'With picture', subject: '', body: `![](/images/${image})` })
  expect(await seen()).toBeUndefined()
  await writings.publishWriting(writing)
  expect(await seen()).toMatchObject({ type: 'image/png' })
  await writings.archiveWriting(writing)
  expect(await seen()).toBeUndefined()

  const project = await projects.createProject()
  await projects.saveProject(project, { ...text, body: `![](/images/${image})` })
  await projects.shareProject(project)
  expect(await seen()).toBeDefined()
  await projects.stopSharingProject(project)
  expect(await seen()).toBeUndefined()
})
