import type { Metadata } from 'next'
import Link from 'next/link'
import { SITE } from '../../site'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } }

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; refused?: string }> }) {
  const { next = '/', refused } = await searchParams
  return (
    <main className="login">
      <h1>Sign in</h1>
      {refused !== undefined && <p className="problem">That didn’t work. Only the owner of this site can sign in.</p>}
      <p>The library, projects and drafts are private.</p>
      <a className="button" href={`/auth/github?next=${encodeURIComponent(next)}`}>Sign in with GitHub</a>
      <Link href="/">Back to {SITE.name}</Link>
    </main>
  )
}
