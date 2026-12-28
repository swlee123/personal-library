import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { isOwner } from '../../../server/session'
import { publishedWriting } from '../../../server/writings'
import { showDate } from '../../../site'
import { Bar } from '../../../ui/Bar'
import { Markdown } from '../../../ui/Markdown'

interface Props { params: Promise<{ slug: string }> }

const find = cache(async (slug: string) => (await publishedWriting(decodeURIComponent(slug))) ?? notFound())

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, publishedAt } = await find((await params).slug)
  return { title: title || 'Untitled', openGraph: { type: 'article', title: title || 'Untitled', publishedTime: publishedAt!.toISOString() } }
}

export default async function Page({ params }: Props) {
  const { id, title, body, publishedAt } = await find((await params).slug)
  return (
    <>
      <Bar />
      <main className="column">
        <h1>{title || 'Untitled'}</h1>
        <p className="date">
          <time dateTime={publishedAt!.toISOString()}>{showDate(publishedAt!)}</time>
          {await isOwner() && <> · <Link href={`/write/${id}`}>Edit</Link></>}
        </p>
        <Markdown text={body} />
      </main>
    </>
  )
}
