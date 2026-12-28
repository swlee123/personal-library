import '@fontsource-variable/bricolage-grotesque/opsz.css'
import './landing.css'
import Link from 'next/link'
import { newWriting, signOut } from '../actions'
import { isOwner } from '../server/session'
import { publishedWritings } from '../server/writings'
import { showDate, SITE } from '../site'
import { WritingIndex } from '../ui/WritingIndex'

export default async function Landing() {
  const owner = await isOwner()
  const published = await publishedWritings()
  return (
    <div className="landing">
      <header>
        <strong>{SITE.name}</strong>
        <nav>
          {owner ? (
            <>
              <form action={newWriting}><button>New writing</button></form>
              <Link href="/write">Writings</Link>
              <Link href="/projects">Projects</Link>
              <a href="/library">Library</a>
              <form action={signOut}><button>Sign out</button></form>
            </>
          ) : <Link href="/login">Sign in</Link>}
        </nav>
      </header>
      <WritingIndex writings={published.map(({ publishedAt, ...w }) => ({ ...w, date: showDate(publishedAt, 'short') }))} />
    </div>
  )
}
