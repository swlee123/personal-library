import { NextRequest } from 'next/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const jar = vi.hoisted(() => new Map<string, string>())
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => { jar.set(name, value) },
    delete: (name: string) => { jar.delete(name) },
  }),
}))
vi.mock('react', () => ({ cache: (work: unknown) => work }))

const { GET: start } = await import('../../src/app/auth/github/route')
const { GET: finish } = await import('../../src/app/auth/callback/route')
const { isOwner, sign } = await import('../../src/server/session')

const SITE = 'https://hideout.test'
const answerAs = (id: number) => vi.stubGlobal('fetch', async (url: string) => Response.json(url.includes('access_token') ? { access_token: 'x' } : { id }))

beforeEach(() => {
  jar.clear()
  vi.stubEnv('SESSION_SECRET', 'a'.repeat(32))
  vi.stubEnv('OWNER_GITHUB_ID', '42')
  vi.stubEnv('GITHUB_CLIENT_ID', 'client')
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

async function signIn(next: string, change: { state?: string; cookie?: string } = {}) {
  const sent = await start(new NextRequest(`${SITE}/auth/github?next=${encodeURIComponent(next)}`))
  const state = change.state ?? new URL(sent.headers.get('location')!).searchParams.get('state')
  const cookie = change.cookie ?? sent.cookies.get('login')!.value
  return finish(new NextRequest(`${SITE}/auth/callback?code=c&state=${state}`, { headers: { cookie: `login=${cookie}` } }))
}

test('the owner gets in and lands where they were going', async () => {
  answerAs(42)
  expect((await signIn('/projects')).headers.get('location')).toBe(`${SITE}/projects`)
  expect(await isOwner()).toBe(true)
})

test('any other GitHub account is refused', async () => {
  answerAs(43)
  expect((await signIn('/')).headers.get('location')).toBe(`${SITE}/login?refused`)
  expect(await isOwner()).toBe(false)
})

test('a sign-in this browser did not start is refused', async () => {
  answerAs(42)
  expect((await signIn('/', { state: 'forged' })).headers.get('location')).toContain('refused')
  expect((await signIn('/', { cookie: 'forged' })).headers.get('location')).toContain('refused')
  expect(await isOwner()).toBe(false)
})

test.each(['https://evil.test/', '//evil.test', '/\\evil.test'])('never sends the owner to %s', async (next) => {
  answerAs(42)
  expect(new URL((await signIn(next)).headers.get('location')!).origin).toBe(SITE)
})

test('a ticket made for something else is not a session', async () => {
  jar.set('session', await sign('login', { sub: '42' }, 60))
  expect(await isOwner()).toBe(false)
})

test('nobody is the owner while none is set', async () => {
  vi.stubEnv('OWNER_GITHUB_ID', undefined)
  jar.set('session', await sign('session', { sub: 'undefined' }, 60))
  expect(await isOwner()).toBe(false)
})
