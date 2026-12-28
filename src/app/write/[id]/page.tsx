import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { subjects, writingById } from '../../../server/writings'
import { WritingDesk } from '../../../ui/WritingDesk'

export const metadata: Metadata = { title: 'Write', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const writing = (await writingById((await params).id)) ?? notFound()
  return <WritingDesk key={writing.id} id={writing.id} text={{ title: writing.title, subject: writing.subject, body: writing.body }} slug={writing.slug} status={writing.status} subjects={await subjects()} />
}
