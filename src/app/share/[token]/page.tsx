import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { STATUSES } from '../../../projects'
import { sharedProject } from '../../../server/projects'
import { SITE } from '../../../site'
import { Markdown } from '../../../ui/Markdown'

// The address is the key to this page, so it must not be passed on to linked sites or search engines.
export const metadata: Metadata = { title: 'Project', robots: { index: false }, referrer: 'no-referrer' }

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { title, status, summary, url, body } = (await sharedProject((await params).token)) ?? notFound()
  return (
    <main className="column">
      <span className={`status ${status}`}>{STATUSES[status]}</span>
      <h1>{title || 'Untitled project'}</h1>
      <p className="summary">{summary}</p>
      {url && <p className="date"><a href={url} rel="noreferrer">{url.replace(/^https?:\/\/(www\.)?/, '')}</a></p>}
      <Markdown text={body} />
      <p className="shown-by">Shared with you from {SITE.name}.</p>
    </main>
  )
}
