import Link from 'next/link'
import { isOwner } from '../server/session'
import { SITE } from '../site'

export async function Bar() {
  return (
    <header className="bar">
      <Link href="/">{SITE.name}</Link>
      {await isOwner() && (
        <nav>
          <Link href="/write">Writings</Link>
          <Link href="/projects">Projects</Link>
          <a href="/library">Library</a>
        </nav>
      )}
    </header>
  )
}
