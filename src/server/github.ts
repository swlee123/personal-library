import 'server-only'

/** Trades the code GitHub sent back for the id of whoever signed in. */
export async function githubUserId(code: string, verifier: string) {
  const reply = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, code_verifier: verifier }),
  })
  const { access_token: token } = await reply.json()
  if (!token) return undefined
  const user = await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } })
  return user.ok ? String((await user.json()).id) : undefined
}
