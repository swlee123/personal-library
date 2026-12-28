import type { Metadata } from 'next'
import { refresh } from 'next/cache'
import Link from 'next/link'
import { newWriting } from '../../actions'
import { allWritings, archiveWriting, publishWriting, type WritingRow } from '../../server/writings'
import { showDate } from '../../site'
import { Bar } from '../../ui/Bar'

export const metadata: Metadata = { title: 'Writings', robots: { index: false } }

const GROUPS = [
  { status: 'draft', name: 'Drafts' },
  { status: 'published', name: 'Published' },
  { status: 'archived', name: 'Archived' },
] as const

async function publish(id: string) {
  'use server'
  await publishWriting(id)
  refresh()
}

async function archive(id: string) {
  'use server'
  await archiveWriting(id)
  refresh()
}

function Row({ writing: { id, title, subject, slug, status, publishedAt, updatedAt } }: { writing: WritingRow }) {
  const date = status === 'draft' ? `Edited ${showDate(updatedAt)}` : showDate(publishedAt!)
  const name = title || 'Untitled'
  return (
    <li>
      <Link href={`/write/${id}`}>{name}</Link>
      <small>{[subject, date].filter(Boolean).join(' · ')}</small>
      <div>
        <Link href={`/write/${id}`} aria-label={`Edit ${name}`}>Edit</Link>
        {status === 'published'
          ? <><Link href={`/writings/${slug}`} aria-label={`View ${name}`}>View</Link><form action={archive.bind(null, id)}><button aria-label={`Archive ${name}`}>Archive</button></form></>
          : <form action={publish.bind(null, id)}><button aria-label={`Publish ${name}`}>{status === 'draft' ? 'Publish' : 'Publish again'}</button></form>}
      </div>
    </li>
  )
}

export default async function Page() {
  const writings = await allWritings()
  return (
    <>
      <Bar />
      <main className="column wide">
        <div className="heading">
          <h1>Writings</h1>
          <form action={newWriting}><button className="button">New writing</button></form>
        </div>
        {!writings.length && <p className="empty">Start your first piece with New writing. It stays a draft until you publish it.</p>}
        {GROUPS.map(({ status, name }) => {
          const group = writings.filter((w) => w.status === status)
          return group.length > 0 && (
            <section key={status} className="shelf">
              <h2>{name} <span>{group.length}</span></h2>
              {status === 'archived' && <p>Off the site, but kept here for you.</p>}
              <ul>{group.map((w) => <Row key={w.id} writing={w} />)}</ul>
            </section>
          )
        })}
      </main>
    </>
  )
}
