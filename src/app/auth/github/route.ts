import { createHash, randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { cookieRules, sign } from '../../../server/session'

const MINUTES = 10

export async function GET(request: NextRequest) {
  const state = randomBytes(24).toString('base64url')
  const verifier = randomBytes(32).toString('base64url')
  const next = request.nextUrl.searchParams.get('next') ?? '/'
  const to = new URL('https://github.com/login/oauth/authorize')
  to.search = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID!, state, allow_signup: 'false',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  }).toString()
  const response = NextResponse.redirect(to)
  response.cookies.set('login', await sign('login', { state, verifier, next }, MINUTES * 60), { ...cookieRules, maxAge: MINUTES * 60 })
  return response
}
