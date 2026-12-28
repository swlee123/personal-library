import Link from 'next/link'
import { newWriting, signOut } from '../actions'
import { isOwner } from '../server/session'
import { drafts, publishedWritings } from '../server/writings'
import { showDate, SITE } from '../site'

export default async function Landing() {
  const owner = await isOwner()
  const [published, unfinished] = await Promise.all([publishedWritings(), owner ? drafts() : []])
  return (
    <div className="landing">
      <main>
        <h1>{SITE.name}</h1>
        <p className="about">{SITE.about}</p>
        <details className="writings">
          <summary>Writings</summary>
          <ul>
            {unfinished.map((w) => (
              <li key={w.id}><Link href={`/write/${w.id}`}><span>{w.title || 'Untitled'}</span><span className="draft">Draft, only you see this</span></Link></li>
            ))}
            {published.map((w) => (
              <li key={w.slug}><Link href={`/writings/${w.slug}`}><span>{w.title || 'Untitled'}</span><time dateTime={w.publishedAt.toISOString()}>{showDate(w.publishedAt)}</time></Link></li>
            ))}
          </ul>
          {!published.length && !unfinished.length && <p>Nothing here yet.</p>}
        </details>
      </main>
      <footer>
        {owner ? (
          <>
            <form action={newWriting}><button>New writing</button></form>
            <Link href="/projects">Projects</Link>
            <a href="/library">Library</a>
            <form action={signOut}><button>Sign out</button></form>
          </>
        ) : <Link href="/login">Sign in</Link>}
      </footer>
    </div>
  )
}
