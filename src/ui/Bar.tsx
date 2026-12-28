import Link from 'next/link'
import { newWriting } from '../actions'
import { isOwner } from '../server/session'
import { SITE } from '../site'

export async function Bar() {
  return (
    <header className="bar">
      <Link href="/">{SITE.name}</Link>
      {await isOwner() && (
        <nav>
          <Link href="/projects">Projects</Link>
          <a href="/library">Library</a>
          <form action={newWriting}><button className="button plain">New writing</button></form>
        </nav>
      )}
    </header>
  )
}
