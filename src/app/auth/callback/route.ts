import { NextResponse, type NextRequest } from 'next/server'
import { githubUserId } from '../../../server/github'
import { startSession, verify } from '../../../server/session'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const refused = NextResponse.redirect(new URL('/login?refused', origin))
  refused.cookies.delete('login')
  const code = searchParams.get('code')
  const login = await verify('login', request.cookies.get('login')?.value)
  if (!code || !login || login.state !== searchParams.get('state')) return refused
  const id = await githubUserId(code, login.verifier as string)
  if (!id || id !== process.env.OWNER_GITHUB_ID) return refused

  await startSession(id)
  // Only addresses on this site, so a crafted login link can't send the owner elsewhere.
  const next = new URL(login.next as string, origin)
  const response = NextResponse.redirect(next.origin === origin ? next : new URL('/', origin))
  response.cookies.delete('login')
  return response
}
