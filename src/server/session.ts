import 'server-only'
import { jwtVerify, SignJWT } from 'jose'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'

const SESSION = 'session'
const SESSION_DAYS = 30
const DAY = 24 * 60 * 60

function key() {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters')
  return new TextEncoder().encode(secret)
}

/** `use` keeps a ticket made for one purpose from passing for another. */
export const sign = (use: string, data: Record<string, string>, seconds: number) =>
  new SignJWT(data).setProtectedHeader({ alg: 'HS256' }).setAudience(use).setExpirationTime(`${seconds}s`).sign(key())

export async function verify(use: string, ticket?: string) {
  if (!ticket) return undefined
  const checked = await jwtVerify(ticket, key(), { audience: use, algorithms: ['HS256'] }).catch(() => undefined)
  return checked?.payload
}

export const cookieRules = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' } as const

export async function startSession(githubId: string) {
  const maxAge = SESSION_DAYS * DAY
  ;(await cookies()).set(SESSION, await sign(SESSION, { sub: githubId }, maxAge), { ...cookieRules, maxAge })
}

export async function endSession() {
  ;(await cookies()).delete(SESSION)
}

/** The site has one owner, and everyone else is a visitor. */
export const isOwner = cache(async () => {
  const session = await verify(SESSION, (await cookies()).get(SESSION)?.value)
  return !!session?.sub && session.sub === process.env.OWNER_GITHUB_ID
})

// Everything private calls one of these itself, because each can be reached without its page.

/** For reading: visitors are sent to sign in. */
export async function requireOwner(from: string) {
  if (!(await isOwner())) redirect(`/login?next=${encodeURIComponent(from)}`)
}

/** For changing: refuses in place, so that a page with unsaved text stays open. */
export async function ownerOnly() {
  if (!(await isOwner())) throw new Error('Sign in first')
}
