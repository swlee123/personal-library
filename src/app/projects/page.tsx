import type { Metadata } from 'next'
import Link from 'next/link'
import { newProject } from '../../actions'
import { STATUSES } from '../../projects'
import { allProjects } from '../../server/projects'
import { showDate } from '../../site'
import { Bar } from '../../ui/Bar'

export const metadata: Metadata = { title: 'Projects', robots: { index: false } }

export default async function Page() {
  const projects = await allProjects()
  return (
    <>
      <Bar />
      <main className="column wide">
        <div className="heading">
          <h1>Projects</h1>
          <form action={newProject}><button className="button">New project</button></form>
        </div>
        {!projects.length && <p className="empty">Add what you are working on. Only you can see this page, and you can send someone a link to a single project.</p>}
        <div className="cards">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="card">
              <span className={`status ${p.status}`}>{STATUSES[p.status]}</span>
              <h2>{p.title || 'Untitled project'}</h2>
              <p>{p.summary}</p>
              <small>{p.shareToken ? 'Shared by link · ' : ''}Updated {showDate(p.updatedAt)}</small>
            </Link>
          ))}
        </div>
      </main>
    </>
  )
}
