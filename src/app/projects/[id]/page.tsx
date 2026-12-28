import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { projectById } from '../../../server/projects'
import { ProjectDesk } from '../../../ui/ProjectDesk'

export const metadata: Metadata = { title: 'Project', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id, title, status, summary, url, body, shareToken } = (await projectById((await params).id)) ?? notFound()
  return <ProjectDesk key={id} id={id} text={{ title, status, summary, url, body }} shareToken={shareToken} />
}
